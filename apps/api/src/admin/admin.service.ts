import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@livio/db';
import {
  initialRolePermissions,
  systemRoleKeys,
  type AuthenticatedActor,
  type SystemRoleKey,
} from '@livio/shared';
import { SupabaseAdminService } from '../auth/supabase-admin.service';
import { hasValidMembershipScope, requiresClientBinding } from '../auth/client-scope';
import { AuditService } from '../common/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AccessAlertSettingsInput,
  CreateRoleInput,
  CreateUserInput,
  UserRolesInput,
  UserStatusInput,
} from './admin.schemas';

const defaultAccessAlerts: AccessAlertSettingsInput = { enabled: false, times: ['09:00'] };

function settingsObject(value: Prisma.JsonValue): Record<string, Prisma.JsonValue> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, Prisma.JsonValue>)
    : {};
}

function readAccessAlerts(settings: Record<string, Prisma.JsonValue>): AccessAlertSettingsInput {
  const value = settings.accessAlerts;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return defaultAccessAlerts;
  const candidate = value as Record<string, Prisma.JsonValue>;
  const times = Array.isArray(candidate.times)
    ? candidate.times.filter((time): time is string => typeof time === 'string')
    : defaultAccessAlerts.times;
  return { enabled: candidate.enabled === true, times };
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly supabaseAdmin: SupabaseAdminService,
    private readonly audit: AuditService,
  ) {}

  private async checkRolesAndClient(
    database: Pick<Prisma.TransactionClient, 'role' | 'client'>,
    organizationId: string,
    { roleIds, clientId }: UserRolesInput,
  ) {
    const roles = await database.role.findMany({
      where: { id: { in: roleIds }, organizationId },
    });
    if (roles.length !== roleIds.length) throw new NotFoundException('Papel não encontrado');
    if (!roles.length || (requiresClientBinding(roles.map((role) => role.key)) && !clientId))
      throw new BadRequestException('O perfil Cliente exige vínculo com um cliente da organização');
    if (
      clientId &&
      !(await database.client.findFirst({
        where: { id: clientId, organizationId, deletedAt: null },
      }))
    )
      throw new NotFoundException('Cliente não encontrado');
  }

  async createUser(actor: AuthenticatedActor, input: CreateUserInput) {
    await this.checkRolesAndClient(this.prisma, actor.organizationId, input);
    const invitation = await this.supabaseAdmin.invite(input.email, input.fullName, input.delivery);
    const authUser = invitation.user;
    try {
      const user = await this.prisma.$transaction(async (transaction) => {
        await transaction.profile.upsert({
          where: { id: authUser.id },
          create: { id: authUser.id, email: input.email, fullName: input.fullName },
          update: { email: input.email, fullName: input.fullName },
        });
        const user = await transaction.user.create({
          data: {
            authUserId: authUser.id,
            organizationId: actor.organizationId,
            email: input.email,
            fullName: input.fullName,
            passwordHash: null,
            status: 'ACTIVE',
            ...(input.clientId ? { clientId: input.clientId } : {}),
            roles: {
              create: input.roleIds.map((roleId) => ({
                organizationId: actor.organizationId,
                roleId,
                assignedById: actor.userId,
              })),
            },
          },
          select: {
            id: true,
            email: true,
            fullName: true,
            status: true,
            clientId: true,
            createdAt: true,
          },
        });
        await transaction.organizationMember.create({
          data: {
            organizationId: actor.organizationId,
            profileId: authUser.id,
            userId: user.id,
            clientId: input.clientId,
            status: 'ACTIVE',
            roles: {
              create: input.roleIds.map((roleId) => ({
                organizationId: actor.organizationId,
                roleId,
                assignedByMembershipId: actor.membershipId,
              })),
            },
          },
        });
        await this.audit.record(transaction, {
          organizationId: actor.organizationId,
          actorUserId: actor.userId,
          actorSessionId: actor.sessionId,
          action: 'CREATE',
          resource: 'user',
          resourceId: user.id,
          after: user,
        });
        return user;
      });
      return {
        ...user,
        ...(invitation.invitationUrl ? { invitationUrl: invitation.invitationUrl } : {}),
      };
    } catch (error) {
      // Never remove an Auth identity that already belongs to another organization.
      if ((await this.prisma.organizationMember.count({ where: { profileId: authUser.id } })) === 0)
        await this.supabaseAdmin.removeUser(authUser.id);
      throw error;
    }
  }

  async createRecoveryLink(actor: AuthenticatedActor, userId: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        organizationId: actor.organizationId,
        status: 'ACTIVE',
        deletedAt: null,
      },
      select: {
        id: true,
        membership: {
          select: {
            organizationId: true,
            status: true,
            profile: {
              select: {
                id: true,
                memberships: {
                  where: { organizationId: { not: actor.organizationId } },
                  select: { id: true },
                  take: 1,
                },
              },
            },
          },
        },
      },
    });
    const membership = user?.membership;
    if (
      !user ||
      !membership ||
      membership.organizationId !== actor.organizationId ||
      membership.status !== 'ACTIVE'
    ) {
      throw new NotFoundException('Usuário ativo não encontrado');
    }
    // A recuperação do Auth pertence à identidade global, inclusive após reativação de vínculos.
    if (membership.profile.memberships.length) {
      throw new ForbiddenException('Oriente o usuário a recuperar a senha pelo e-mail cadastrado');
    }
    const recoveryUrl = await this.supabaseAdmin.recoveryLink(membership.profile.id);
    await this.prisma.$transaction(async (transaction) => {
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'UPDATE',
        resource: 'user',
        resourceId: user.id,
        metadata: { recoveryLinkIssued: true },
      });
    });
    return { recoveryUrl };
  }

  listUsers(actor: AuthenticatedActor) {
    return this.prisma.user.findMany({
      where: { organizationId: actor.organizationId, deletedAt: null },
      select: {
        id: true,
        email: true,
        fullName: true,
        status: true,
        clientId: true,
        lastLoginAt: true,
        roles: { select: { role: { select: { id: true, key: true, name: true } } } },
      },
      orderBy: { fullName: 'asc' },
    });
  }

  private async lockUser(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    userId: string,
  ) {
    const [before] = await transaction.$queryRaw<
      Prisma.UserGetPayload<{ select: { status: true; clientId: true } }>[]
    >`
        SELECT status, client_id AS "clientId" FROM public.users
        WHERE id = ${userId}::uuid AND organization_id = ${organizationId}::uuid
          AND deleted_at IS NULL
        FOR UPDATE
      `;
    if (!before) throw new NotFoundException('Usuário não encontrado');
    return before;
  }

  async setUserStatus(actor: AuthenticatedActor, userId: string, input: UserStatusInput) {
    return this.prisma.$transaction(async (transaction) => {
      const before = await this.lockUser(transaction, actor.organizationId, userId);
      if (input.status === 'ACTIVE') {
        const membership = await transaction.organizationMember.findUnique({
          where: { userId },
          include: { roles: { include: { role: true } }, client: true },
        });
        if (
          !membership ||
          membership.organizationId !== actor.organizationId ||
          !hasValidMembershipScope(membership)
        )
          throw new BadRequestException('Corrija o vínculo do perfil antes de ativar o usuário');
      }
      const user = await transaction.user.update({
        where: { id: userId },
        data: {
          status: input.status,
          membership: { update: { status: input.status } },
        },
        select: { id: true, email: true, fullName: true, status: true },
      });
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'UPDATE',
        resource: 'user',
        resourceId: userId,
        before: { status: before.status },
        after: user,
        metadata: { membershipStatusChanged: before.status !== user.status },
      });
      return user;
    });
  }

  async setUserRoles(actor: AuthenticatedActor, userId: string, input: UserRolesInput) {
    const { organizationId } = actor;
    return this.prisma.$transaction(async (transaction) => {
      const user = await this.lockUser(transaction, organizationId, userId);
      const membership = await transaction.organizationMember.findFirst({
        where: { organizationId, userId },
        select: { id: true, status: true, clientId: true, roles: { select: { roleId: true } } },
      });
      if (!membership) throw new NotFoundException('Vínculo não encontrado');
      if (user.status !== 'ACTIVE' || membership.status !== 'ACTIVE')
        throw new BadRequestException('Reative o usuário antes de alterar seus perfis');
      const clientId = input.clientId === undefined ? membership.clientId : input.clientId;
      await this.checkRolesAndClient(transaction, organizationId, {
        roleIds: input.roleIds,
        ...(clientId ? { clientId } : {}),
      });
      await transaction.organizationMemberRole.deleteMany({
        where: { organizationId, membershipId: membership.id, roleId: { notIn: input.roleIds } },
      });
      await transaction.organizationMemberRole.createMany({
        data: input.roleIds.map((roleId) => ({
          organizationId,
          membershipId: membership.id,
          roleId,
          assignedByMembershipId: actor.membershipId,
        })),
        skipDuplicates: true,
      });
      await transaction.userRole.deleteMany({
        where: { organizationId, userId, roleId: { notIn: input.roleIds } },
      });
      await transaction.userRole.createMany({
        data: input.roleIds.map((roleId) => ({
          organizationId,
          userId,
          roleId,
          assignedById: actor.userId,
        })),
        skipDuplicates: true,
      });
      if (clientId !== membership.clientId || clientId !== user.clientId) {
        await transaction.user.update({
          where: { id: userId },
          data: { clientId, membership: { update: { clientId } } },
        });
      }
      const before = {
        roleIds: membership.roles.map(({ roleId }) => roleId).sort(),
        clientId: membership.clientId,
      };
      const after = { roleIds: [...input.roleIds].sort(), clientId };
      await this.audit.record(transaction, {
        organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'UPDATE',
        resource: 'user',
        resourceId: userId,
        before,
        after,
      });
      return { id: userId, ...after };
    });
  }

  async createRole(actor: AuthenticatedActor, input: CreateRoleInput) {
    return this.prisma.$transaction(async (transaction) => {
      const permissions = await transaction.permission.findMany({
        where: { organizationId: actor.organizationId, OR: input.permissions },
      });
      if (permissions.length !== input.permissions.length)
        throw new NotFoundException('Permissão não encontrada');
      const role = await transaction.role.create({
        data: {
          organizationId: actor.organizationId,
          key: input.key,
          name: input.name,
          description: input.description,
          permissions: {
            create: permissions.map((permission) => ({
              organizationId: actor.organizationId,
              permissionId: permission.id,
            })),
          },
        },
        include: { permissions: { include: { permission: true } } },
      });
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'CREATE',
        resource: 'role',
        resourceId: role.id,
        after: role,
      });
      return role;
    });
  }

  listRoles(actor: AuthenticatedActor) {
    return this.prisma.role.findMany({
      where: { organizationId: actor.organizationId },
      include: { permissions: { include: { permission: true } } },
      orderBy: { name: 'asc' },
    });
  }

  async getAccessAlertSettings(actor: AuthenticatedActor) {
    if (!actor.isAdministrator) throw new ForbiddenException('Acesso exclusivo para Administrador');
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: actor.organizationId },
      select: { settings: true, timezone: true },
    });
    return {
      ...readAccessAlerts(settingsObject(organization.settings)),
      timezone: organization.timezone,
    };
  }

  async updateAccessAlertSettings(actor: AuthenticatedActor, input: AccessAlertSettingsInput) {
    if (!actor.isAdministrator) throw new ForbiddenException('Acesso exclusivo para Administrador');
    return this.prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT id FROM organizations WHERE id = ${actor.organizationId}::uuid FOR UPDATE`;
      const organization = await transaction.organization.findUniqueOrThrow({
        where: { id: actor.organizationId },
        select: { settings: true, timezone: true },
      });
      const settings = settingsObject(organization.settings);
      const before = readAccessAlerts(settings);
      const after = {
        enabled: input.enabled,
        times: [...input.times].sort(),
        ...(input.enabled ? { lastDigestAt: new Date().toISOString() } : {}),
      };
      await transaction.organization.update({
        where: { id: actor.organizationId },
        data: { settings: { ...settings, accessAlerts: after } as Prisma.InputJsonValue },
      });
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'UPDATE',
        resource: 'organization',
        resourceId: actor.organizationId,
        before: { accessAlerts: before },
        after: { accessAlerts: input },
      });
      return { ...input, times: after.times, timezone: organization.timezone };
    });
  }

  async reconcileSystemRoles(actor: AuthenticatedActor) {
    const roleNames: Record<SystemRoleKey, string> = {
      administrator: 'Administrador',
      lawyer: 'Advogado',
      secretary: 'Secretaria',
      finance: 'Financeiro',
      client: 'Cliente',
    };
    await this.prisma.$transaction(async (transaction) => {
      const permissions = await transaction.permission.findMany({
        where: { organizationId: actor.organizationId },
      });
      const permissionByCode = new Map(
        permissions.map((permission) => [
          `${permission.resource}:${permission.action}`,
          permission.id,
        ]),
      );
      for (const key of systemRoleKeys) {
        const role = await transaction.role.upsert({
          where: { organizationId_key: { organizationId: actor.organizationId, key } },
          create: {
            organizationId: actor.organizationId,
            key,
            name: roleNames[key],
            isSystem: true,
          },
          update: { name: roleNames[key], isSystem: true },
        });
        const permissionIds = initialRolePermissions[key].map((code) => permissionByCode.get(code));
        if (permissionIds.some((id) => !id))
          throw new NotFoundException('Catálogo de permissões incompleto');
        await transaction.rolePermission.deleteMany({
          where: { organizationId: actor.organizationId, roleId: role.id },
        });
        await transaction.rolePermission.createMany({
          data: permissionIds.map((permissionId) => ({
            organizationId: actor.organizationId,
            roleId: role.id,
            permissionId: permissionId!,
          })),
          skipDuplicates: true,
        });
        await this.audit.record(transaction, {
          organizationId: actor.organizationId,
          actorUserId: actor.userId,
          actorSessionId: actor.sessionId,
          action: 'UPDATE',
          resource: 'role',
          resourceId: role.id,
          after: { key, permissions: initialRolePermissions[key] },
        });
      }
    });
    return this.listRoles(actor);
  }
}
