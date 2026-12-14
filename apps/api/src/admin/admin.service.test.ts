import type { AuthenticatedActor } from '@livio/shared';
import { createClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { SupabaseAdminService } from '../auth/supabase-admin.service';
import { AdminService } from './admin.service';
import { userRolesSchema } from './admin.schemas';

vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn() }));

const actor: AuthenticatedActor = {
  organizationId: 'org',
  userId: 'admin',
  membershipId: 'admin-membership',
  sessionId: 'session',
  isAdministrator: true,
  permissions: ['users:manage'],
};
const lawyer = { id: 'role-lawyer', key: 'lawyer' };
const portal = { id: 'role-client', key: 'client' };

function fixture(clientId: string | null = 'linked-client') {
  const transaction = {
    $queryRaw: vi.fn().mockResolvedValue([{ status: 'ACTIVE', clientId }]),
    organizationMember: {
      findFirst: vi.fn().mockResolvedValue({
        id: 'member',
        status: 'ACTIVE',
        clientId,
        roles: [{ roleId: 'former-role' }],
      }),
    },
    role: { findMany: vi.fn().mockResolvedValue([lawyer]) },
    client: { findFirst: vi.fn().mockResolvedValue({ id: clientId }) },
    organizationMemberRole: {
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      createMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    userRole: {
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      createMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    user: { update: vi.fn().mockResolvedValue({ id: 'user' }) },
  };
  const prisma = {
    $transaction: vi.fn((run: (target: typeof transaction) => unknown) => run(transaction)),
  };
  const audit = { record: vi.fn() };
  return {
    transaction,
    audit,
    service: new AdminService(prisma as never, {} as never, audit as never),
  };
}

describe('reatribuição de papéis', () => {
  it('sincroniza as atribuições, preserva o vínculo omitido e audita a mudança', async () => {
    const { service, transaction, audit } = fixture();
    await expect(service.setUserRoles(actor, 'user', { roleIds: [lawyer.id] })).resolves.toEqual({
      id: 'user',
      clientId: 'linked-client',
      roleIds: [lawyer.id],
    });
    expect(transaction.$queryRaw).toHaveBeenCalledWith(expect.any(Array), 'user', 'org');
    expect(transaction.organizationMemberRole.deleteMany).toHaveBeenCalledWith({
      where: { organizationId: 'org', membershipId: 'member', roleId: { notIn: [lawyer.id] } },
    });
    expect(transaction.userRole.deleteMany).toHaveBeenCalledWith({
      where: { organizationId: 'org', userId: 'user', roleId: { notIn: [lawyer.id] } },
    });
    expect(transaction.organizationMemberRole.createMany).toHaveBeenCalledWith({
      data: [
        {
          organizationId: 'org',
          membershipId: 'member',
          roleId: lawyer.id,
          assignedByMembershipId: 'admin-membership',
        },
      ],
      skipDuplicates: true,
    });
    expect(transaction.userRole.createMany).toHaveBeenCalledWith({
      data: [{ organizationId: 'org', userId: 'user', roleId: lawyer.id, assignedById: 'admin' }],
      skipDuplicates: true,
    });
    expect(transaction.user.update).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(
      transaction,
      expect.objectContaining({
        before: { roleIds: ['former-role'], clientId: 'linked-client' },
        after: { roleIds: [lawyer.id], clientId: 'linked-client' },
      }),
    );
  });

  it('liga um cliente ativo ao membro de portal em ambos os registros', async () => {
    const { service, transaction } = fixture(null);
    transaction.role.findMany.mockResolvedValue([portal]);
    transaction.client.findFirst.mockResolvedValue({ id: 'new-client' });
    await expect(
      service.setUserRoles(actor, 'user', { roleIds: [portal.id], clientId: 'new-client' }),
    ).resolves.toMatchObject({ clientId: 'new-client' });
    expect(transaction.client.findFirst).toHaveBeenCalledWith({
      where: { id: 'new-client', organizationId: 'org', deletedAt: null },
    });
    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: 'user' },
      data: { clientId: 'new-client', membership: { update: { clientId: 'new-client' } } },
    });
  });

  it('permite remover vínculo por comando explícito quando o perfil é profissional', async () => {
    const { service, transaction } = fixture();
    await expect(
      service.setUserRoles(actor, 'user', { roleIds: [lawyer.id], clientId: null }),
    ).resolves.toMatchObject({ clientId: null });
    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: 'user' },
      data: { clientId: null, membership: { update: { clientId: null } } },
    });
  });

  it('bloqueia cliente sem vínculo, cliente externo e papel externo antes das escritas', async () => {
    const { service, transaction } = fixture();
    transaction.role.findMany.mockResolvedValue([portal]);
    await expect(
      service.setUserRoles(actor, 'user', { roleIds: [portal.id], clientId: null }),
    ).rejects.toMatchObject({ status: 400 });
    transaction.client.findFirst.mockResolvedValue(null);
    await expect(
      service.setUserRoles(actor, 'user', { roleIds: [portal.id], clientId: 'foreign' }),
    ).rejects.toMatchObject({ status: 404 });
    transaction.role.findMany.mockResolvedValue([]);
    await expect(
      service.setUserRoles(actor, 'user', { roleIds: ['foreign'] }),
    ).rejects.toMatchObject({ status: 404 });
    expect(transaction.organizationMemberRole.deleteMany).not.toHaveBeenCalled();
    expect(transaction.userRole.createMany).not.toHaveBeenCalled();
  });

  it('nega membro de outro tenant e respeita a suspensão lida sob lock', async () => {
    const { service, transaction } = fixture();
    transaction.$queryRaw.mockResolvedValueOnce([]);
    await expect(
      service.setUserRoles(actor, 'foreign', { roleIds: [lawyer.id] }),
    ).rejects.toMatchObject({ status: 404 });
    transaction.$queryRaw.mockResolvedValueOnce([{ status: 'SUSPENDED', clientId: null }]);
    await expect(
      service.setUserRoles(actor, 'user', { roleIds: [lawyer.id] }),
    ).rejects.toMatchObject({
      status: 400,
    });
    expect(transaction.organizationMemberRole.deleteMany).not.toHaveBeenCalled();
  });

  it('recusa papéis duplicados e preserva a intenção explícita de retirar vínculo', () => {
    const roleId = '10000000-0000-4000-8000-000000000001';
    expect(userRolesSchema.safeParse({ roleIds: [roleId, roleId] }).success).toBe(false);
    expect(userRolesSchema.safeParse({ roleIds: [roleId], organizationId: roleId }).success).toBe(
      false,
    );
    expect(userRolesSchema.parse({ roleIds: [roleId], clientId: null }).clientId).toBeNull();
  });
});

describe('recuperação administrativa', () => {
  function recoveryFixture() {
    const profile = { id: 'auth-profile', memberships: [] as Array<{ id: string }> };
    const user = {
      id: 'user',
      email: 'conta@example.test',
      membership: { organizationId: actor.organizationId, status: 'ACTIVE', profile },
    };
    const transaction = {};
    const prisma = {
      user: { findFirst: vi.fn().mockResolvedValue(user) },
      $transaction: vi.fn((run: (target: typeof transaction) => unknown) => run(transaction)),
    };
    const auth = { recoveryLink: vi.fn().mockResolvedValue('https://example.test/recovery') };
    const audit = { record: vi.fn() };
    const service = new AdminService(prisma as never, auth as never, audit as never);
    return { profile, user, transaction, prisma, auth, audit, service };
  }

  it('emite pelo ID da identidade de um único escritório e audita a emissão', async () => {
    const { prisma, service, auth, audit, transaction } = recoveryFixture();
    await expect(service.createRecoveryLink(actor, 'user')).resolves.toEqual({
      recoveryUrl: 'https://example.test/recovery',
    });
    const [lookup] = prisma.user.findFirst.mock.calls[0] ?? [];
    expect(lookup).toHaveProperty('where', {
      id: 'user',
      organizationId: 'org',
      status: 'ACTIVE',
      deletedAt: null,
    });
    expect(lookup).toHaveProperty('select.membership.select.profile.select.memberships.where', {
      organizationId: { not: 'org' },
    });
    expect(auth.recoveryLink).toHaveBeenCalledWith('auth-profile');
    expect(audit.record).toHaveBeenCalledWith(
      transaction,
      expect.objectContaining({ resourceId: 'user', metadata: { recoveryLinkIssued: true } }),
    );
  });

  it('encaminha identidade vinculada a outro escritório para a recuperação pelo próprio usuário', async () => {
    const { profile, service, auth, audit } = recoveryFixture();
    profile.memberships.push({ id: 'other-membership' });
    await expect(service.createRecoveryLink(actor, 'user')).rejects.toMatchObject({ status: 403 });
    expect(auth.recoveryLink).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('recusa o cadastro com vínculo suspenso antes de solicitar um link', async () => {
    const { user, service, auth } = recoveryFixture();
    user.membership.status = 'SUSPENDED';
    await expect(service.createRecoveryLink(actor, 'user')).rejects.toMatchObject({ status: 404 });
    expect(auth.recoveryLink).not.toHaveBeenCalled();
  });
});

describe('identidade de recuperação no Auth', () => {
  function providerFixture() {
    const user = { id: 'auth-profile', email: 'atual@example.test' };
    const getUserById = vi.fn().mockResolvedValue({ data: { user }, error: null });
    const generateLink = vi.fn().mockResolvedValue({
      data: { user, properties: { hashed_token: 'synthetic-token' } },
      error: null,
    });
    vi.mocked(createClient).mockReturnValueOnce({
      auth: { admin: { getUserById, generateLink } },
    } as never);
    const values = {
      SUPABASE_AUTH_REDIRECT_URL: 'http://127.0.0.1:3010/auth/confirm',
      SUPABASE_URL: 'http://127.0.0.1:54321',
      SUPABASE_SERVICE_ROLE_KEY: 'synthetic-only',
    };
    const service = new SupabaseAdminService({
      get: (key: keyof typeof values) => values[key],
    } as never);
    return { service, getUserById, generateLink };
  }

  it('resolve o endereço atual do Auth pelo ID e valida a identidade retornada', async () => {
    const { service, getUserById, generateLink } = providerFixture();
    const url = new URL(await service.recoveryLink('auth-profile'));
    expect(getUserById).toHaveBeenCalledWith('auth-profile');
    expect(generateLink).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'recovery', email: 'atual@example.test' }),
    );
    expect(url.origin).toBe('http://127.0.0.1:3010');
    expect(url.searchParams.get('type')).toBe('recovery');
  });

  it('interrompe a emissão quando a conta esperada está indisponível', async () => {
    const { service, getUserById, generateLink } = providerFixture();
    getUserById.mockResolvedValue({ data: { user: null }, error: new Error('indisponível') });
    await expect(service.recoveryLink('auth-profile')).rejects.toMatchObject({ status: 503 });
    expect(generateLink).not.toHaveBeenCalled();
  });

  it('não entrega um link quando o provedor devolve uma identidade diferente', async () => {
    const { service, generateLink } = providerFixture();
    generateLink.mockResolvedValue({
      data: { user: { id: 'other-profile' }, properties: { hashed_token: 'synthetic-token' } },
      error: null,
    });
    await expect(service.recoveryLink('auth-profile')).rejects.toMatchObject({ status: 503 });
  });
});

describe('individually delegated employee permissions', () => {
  const proprietor = {
    ...actor,
    permissions: ['users:manage', 'roles:manage'] as AuthenticatedActor['permissions'],
  };
  const individualPermissions = ['calendar:view', 'calendar:create'] as const;
  function individualFixture() {
    const { transaction, audit } = fixture(null);
    transaction.role.findMany.mockResolvedValue([{ id: 'former-role', key: 'secretary' }]);
    const permissions = individualPermissions.map((code, i) => ({
      id: 'permission-' + i,
      resource: 'calendar',
      action: code.split(':')[1],
    }));
    const tx = Object.assign(transaction, {
      permission: { findMany: vi.fn().mockResolvedValue(permissions) },
      role: {
        ...transaction.role,
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn().mockResolvedValue({ id: 'individual-role' }),
      },
      rolePermission: { deleteMany: vi.fn(), createMany: vi.fn() },
      userRole: { ...transaction.userRole, count: vi.fn().mockResolvedValue(0) },
      organizationMemberRole: {
        ...transaction.organizationMemberRole,
        count: vi.fn().mockResolvedValue(0),
      },
      user: {
        ...transaction.user,
        create: vi
          .fn()
          .mockImplementation(async ({ data }) => ({ id: data.id, email: data.email })),
      },
      profile: { upsert: vi.fn() },
    });
    const memberCreate = vi.fn();
    const db = Object.assign(tx, {
      organizationMember: {
        ...tx.organizationMember,
        create: memberCreate,
        count: vi.fn().mockResolvedValue(1),
      },
      $transaction: vi.fn(async (operation) => operation(tx)),
    });
    const auth = {
      invite: vi.fn().mockResolvedValue({
        user: { id: 'auth-user' },
        invitationUrl: 'https://example.test/invite',
      }),
      removeUser: vi.fn(),
    };
    const service = new AdminService(db as never, auth as never, audit as never);
    return { db, tx, auth, audit, service };
  }
  it('invites an employee with a private role in the same transaction', async () => {
    const { db, tx, service, auth } = individualFixture();
    const result = await service.createUser(proprietor, {
      email: 'secretary@example.test',
      fullName: 'Secretaria QA',
      delivery: 'LINK',
      roleIds: [],
      individualPermissions: [...individualPermissions],
    });
    expect(auth.invite).toHaveBeenCalledOnce();
    expect(db.role.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          key: 'individual-' + result.id,
          isSystem: false,
          organizationId: 'org',
        }),
      }),
    );
    expect(tx.rolePermission.createMany).toHaveBeenCalledWith({
      data: [
        { organizationId: 'org', roleId: 'individual-role', permissionId: 'permission-0' },
        { organizationId: 'org', roleId: 'individual-role', permissionId: 'permission-1' },
      ],
    });
    expect(tx.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          roles: {
            create: [{ organizationId: 'org', roleId: 'individual-role', assignedById: 'admin' }],
          },
        }),
      }),
    );
    expect(db.organizationMember.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          roles: {
            create: [
              {
                organizationId: 'org',
                roleId: 'individual-role',
                assignedByMembershipId: 'admin-membership',
              },
            ],
          },
        }),
      }),
    );
  });
  it('replaces previous role assignments rather than adding permissions to them', async () => {
    const { service, tx, audit } = individualFixture();
    await expect(
      service.setUserRoles(proprietor, 'user', {
        roleIds: [],
        individualPermissions: [...individualPermissions],
      }),
    ).resolves.toMatchObject({ roleIds: ['individual-role'] });
    expect(tx.organizationMemberRole.deleteMany).toHaveBeenCalledWith({
      where: {
        organizationId: 'org',
        membershipId: 'member',
        roleId: { notIn: ['individual-role'] },
      },
    });
    expect(tx.userRole.deleteMany).toHaveBeenCalledWith({
      where: { organizationId: 'org', userId: 'user', roleId: { notIn: ['individual-role'] } },
    });
    expect(audit.record).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({
        resource: 'role',
        after: { userId: 'user', permissions: ['calendar:create', 'calendar:view'] },
      }),
    );
  });
  it('rejects unauthorised, portal, administrator, own-account and shared-role mutations', async () => {
    const { service, tx, auth } = individualFixture();
    const input = { roleIds: [], individualPermissions: [...individualPermissions] };
    await expect(service.setUserRoles(actor, 'user', input)).rejects.toMatchObject({ status: 403 });
    await expect(service.setUserRoles(proprietor, proprietor.userId, input)).rejects.toMatchObject({
      status: 400,
    });
    tx.role.findMany.mockResolvedValueOnce([{ id: 'former-role', key: 'administrator' }]);
    await expect(service.setUserRoles(proprietor, 'user', input)).rejects.toMatchObject({
      status: 400,
    });
    tx.role.findMany.mockResolvedValueOnce([{ id: 'former-role', key: 'client' }]);
    await expect(service.setUserRoles(proprietor, 'user', input)).rejects.toMatchObject({
      status: 400,
    });
    tx.role.findMany.mockResolvedValueOnce([{ id: 'private', key: 'individual-someone-else' }]);
    await expect(
      service.setUserRoles(proprietor, 'user', { roleIds: ['private'] }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.createRole(proprietor, {
        key: 'individual-reserved',
        name: 'Reserved',
        permissions: [],
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.createUser(proprietor, {
        email: 'x@example.test',
        fullName: 'QA',
        delivery: 'LINK',
        roleIds: [],
        individualPermissions: ['users:manage'],
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(auth.invite).not.toHaveBeenCalled();
    expect(tx.rolePermission.deleteMany).not.toHaveBeenCalled();
  });
  it('refuses to modify a private role that has been assigned to another member', async () => {
    const { service, tx } = individualFixture();
    tx.role.findUnique.mockResolvedValue({
      id: 'individual-role',
      isSystem: false,
      permissions: [],
    });
    tx.organizationMemberRole.count.mockResolvedValue(1);
    await expect(
      service.setUserRoles(proprietor, 'user', {
        roleIds: [],
        individualPermissions: [...individualPermissions],
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(tx.rolePermission.deleteMany).not.toHaveBeenCalled();
  });
});
describe('access digest schedule edits', () => {
  it('preserves the cursor for outstanding accesses while changing times of an enabled digest', async () => {
    const lastDigestAt = '2026-01-01T00:00:00.000Z';
    const tx = {
      $queryRaw: vi.fn(),
      organization: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          settings: {
            accessAlerts: { enabled: true, times: ['09:00'], lastDigestAt },
            unrelated: true,
          },
          timezone: 'America/Sao_Paulo',
        }),
        update: vi.fn(),
      },
    };
    const service = new AdminService(
      { $transaction: vi.fn(async (operation) => operation(tx)) } as never,
      {} as never,
      { record: vi.fn() } as never,
    );
    await service.updateAccessAlertSettings(actor, { enabled: true, times: ['18:00', '08:00'] });
    expect(tx.organization.update).toHaveBeenCalledWith({
      where: { id: 'org' },
      data: {
        settings: {
          unrelated: true,
          accessAlerts: { enabled: true, times: ['08:00', '18:00'], lastDigestAt },
        },
      },
    });
  });
});
