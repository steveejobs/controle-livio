import { performance } from 'node:perf_hooks';
import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@livio/db';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { ApiEnvironment, AuthenticatedActor, PermissionCode } from '@livio/shared';
import { recordRequestTiming } from '../common/request-timing';
import { PrismaService } from '../prisma/prisma.service';
import { PUBLIC_ROUTE_KEY } from './public.decorator';
import { hasValidMembershipScope, requiresClientBinding } from './client-scope';
import {
  DISCOVER_ORGANIZATIONS_KEY,
  type OrganizationDiscoveryRequest,
} from './discover-organizations.decorator';

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

type MembershipRow = {
  id: string;
  organizationId: string;
  organization: { legalName: string; tradeName: string | null; slug?: string };
  profile?: { fullName: string | null; email: string };
  userId: string;
  clientId: string | null;
  clientOrganizationId: string | null;
  clientDeletedAt: Date | null;
  roles: Array<{
    organizationId: string;
    role: {
      key: string;
      organizationId: string;
      permissions: Array<{ permission: { resource: string; action: string } }>;
    };
  }>;
};

type MembershipWithPermissions = Omit<MembershipRow, 'clientOrganizationId' | 'clientDeletedAt'> & {
  client: { organizationId: string; deletedAt: Date | null } | null;
};

@Injectable()
export class AuthenticationGuard implements CanActivate {
  private readonly supabase: SupabaseClient;
  private readonly membershipLookups = new Map<string, Promise<MembershipWithPermissions[]>>();

  constructor(
    private readonly reflector: Reflector,
    config: ConfigService<ApiEnvironment, true>,
    private readonly prisma: PrismaService,
  ) {
    this.supabase = createClient(
      config.get('SUPABASE_URL', { infer: true }),
      config.get('SUPABASE_ANON_KEY', { infer: true }),
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }

  private findMemberships(profileId: string, ids: string[]) {
    const key = JSON.stringify([profileId, ids]);
    const inFlight = this.membershipLookups.get(key);
    if (inFlight) return inFlight;

    const lookup = this.prisma
      .$queryRaw<MembershipRow[]>(
        Prisma.sql`
        SELECT
          member.id,
          member.organization_id AS "organizationId",
          jsonb_build_object(
            'legalName', org.legal_name,
            'tradeName', org.trade_name,
            'slug', org.slug
          ) AS organization,
          jsonb_build_object(
            'fullName', profile.full_name,
            'email', profile.email
          ) AS profile,
          member.user_id AS "userId",
          member.client_id AS "clientId",
          client.organization_id AS "clientOrganizationId",
          client.deleted_at AS "clientDeletedAt",
          COALESCE(role_graph.roles, '[]'::jsonb) AS roles
        FROM public.organization_members member
        JOIN public.organizations org ON org.id = member.organization_id
        JOIN public.profiles profile ON profile.id = member.profile_id
        JOIN public.users app_user ON app_user.id = member.user_id
        LEFT JOIN public.clients client ON client.id = member.client_id
        LEFT JOIN LATERAL (
          SELECT jsonb_agg(jsonb_build_object(
            'organizationId', assignment.organization_id,
            'role', jsonb_build_object(
              'organizationId', role.organization_id,
              'key', role.key,
              'permissions', COALESCE(role_permissions.permissions, '[]'::jsonb)
            )
          )) AS roles
          FROM public.organization_member_roles assignment
          JOIN public.roles role ON role.id = assignment.role_id
          LEFT JOIN LATERAL (
            SELECT jsonb_agg(jsonb_build_object('permission',
              jsonb_build_object('resource', permission.resource, 'action', permission.action)
            )) AS permissions
            FROM public.role_permissions grant_row
            JOIN public.permissions permission ON permission.id = grant_row.permission_id
            WHERE grant_row.role_id = role.id
          ) role_permissions ON TRUE
          WHERE assignment.membership_id = member.id
        ) role_graph ON TRUE
        WHERE member.profile_id = ${profileId}::uuid
          AND member.id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})
          AND member.status = 'ACTIVE' AND org.status = 'ACTIVE'
          AND app_user.status = 'ACTIVE' AND app_user.deleted_at IS NULL
      `,
      )
      .then((rows) =>
        rows.map(({ clientOrganizationId, clientDeletedAt, ...membership }) => ({
          ...membership,
          client: clientOrganizationId
            ? { organizationId: clientOrganizationId, deletedAt: clientDeletedAt }
            : null,
        })),
      );
    this.membershipLookups.set(key, lookup);
    void lookup.then(
      () => {
        if (this.membershipLookups.get(key) === lookup) this.membershipLookups.delete(key);
      },
      () => {
        if (this.membershipLookups.get(key) === lookup) this.membershipLookups.delete(key);
      },
    );
    return lookup;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const route = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE_KEY, route);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<OrganizationDiscoveryRequest>();
    const authorization = request.headers.authorization;
    const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined;
    if (!token) throw new UnauthorizedException('Autenticação necessária');

    const claimsStartedAt = performance.now();
    const { data, error } = await this.supabase.auth.getClaims(token);
    recordRequestTiming(request, 'authClaims', performance.now() - claimsStartedAt);
    const profileId = data?.claims.sub;
    const sessionId = data?.claims.session_id;
    if (
      error ||
      typeof profileId !== 'string' ||
      !uuid.test(profileId) ||
      typeof sessionId !== 'string' ||
      !uuid.test(sessionId)
    ) {
      throw new UnauthorizedException('Sessão inválida ou expirada');
    }

    const discover = this.reflector.getAllAndOverride<boolean>(DISCOVER_ORGANIZATIONS_KEY, route);
    const selectedOrganization = discover ? undefined : request.headers['x-organization-id'];
    const organizationId = Array.isArray(selectedOrganization)
      ? selectedOrganization[0]
      : selectedOrganization;
    if (organizationId !== undefined && !uuid.test(organizationId))
      throw new UnauthorizedException('Selecione uma organização válida');

    // A fresh read decides session eligibility on every request. Only the role
    // graph can share an in-flight query, after the caller clears the cutoff.
    const sessionStartedAt = performance.now();
    const grants = await this.prisma.$queryRaw<Array<{ membership_id: string }>>`
      SELECT membership_id FROM public.livio_authorized_session_memberships(
        ${profileId}::uuid, ${sessionId}::uuid, ${organizationId ?? null}::uuid
      )
      ORDER BY membership_id
      LIMIT ${discover ? null : 2}::integer
    `;
    recordRequestTiming(request, 'sessionAuthorization', performance.now() - sessionStartedAt);
    if (grants.length === 0 || (!discover && grants.length !== 1)) {
      throw new UnauthorizedException(
        grants.length > 1
          ? 'Selecione uma organização válida'
          : 'Sessão sem vínculo ativo com esta organização. Entre novamente.',
      );
    }
    const membershipStartedAt = performance.now();
    const memberships = await this.findMemberships(
      profileId,
      grants.map(({ membership_id }) => membership_id),
    );
    recordRequestTiming(
      request,
      'membershipPrismaRoundtrip',
      performance.now() - membershipStartedAt,
    );
    if (!discover && memberships.length !== 1) {
      throw new UnauthorizedException(
        memberships.length > 1
          ? 'Selecione uma organização válida'
          : 'Usuário sem vínculo ativo com esta organização',
      );
    }

    const eligibleMemberships = memberships.filter(hasValidMembershipScope);
    const membership = eligibleMemberships[0];
    if (!membership) {
      throw new UnauthorizedException('Vínculo de acesso inválido; contate o Administrador');
    }
    if (discover) {
      request.organizationChoices = eligibleMemberships
        .map(({ organizationId, organization }) => ({
          id: organizationId,
          name: organization.tradeName ?? organization.legalName,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.id.localeCompare(b.id));
    }

    const clientRestricted = requiresClientBinding(membership.roles.map(({ role }) => role.key));
    const permissions = membership.roles.flatMap(({ role }) =>
      role.permissions.map(
        ({ permission }) => `${permission.resource}:${permission.action}` as PermissionCode,
      ),
    );
    const isAdministrator = membership.roles.some(({ role }) => role.key === 'administrator');
    const actor: AuthenticatedActor = {
      profileId,
      membershipId: membership.id,
      userId: membership.userId,
      organizationId: membership.organizationId,
      isAdministrator,
      sessionId,
      permissions: [...new Set(permissions)],
      ...(clientRestricted && membership.clientId ? { clientId: membership.clientId } : {}),
    };
    if (membership.profile && membership.organization.slug) {
      request.authenticatedSessionSummary = {
        fullName: membership.profile.fullName,
        email: membership.profile.email,
        organizationName: membership.organization.tradeName ?? membership.organization.legalName,
        organizationSlug: membership.organization.slug,
      };
    }
    request.actor = actor;
    return true;
  }
}
