import type { ExecutionContext } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({ getClaims: vi.fn(), getUser: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth }),
}));

import { AuthenticationGuard } from './authentication.guard';
import { DISCOVER_ORGANIZATIONS_KEY } from './discover-organizations.decorator';

const organizationA = '10000000-0000-4000-8000-000000000001';
const organizationB = '20000000-0000-4000-8000-000000000001';
const profileA = '30000000-0000-4000-8000-000000000001';
const profileB = '30000000-0000-4000-8000-000000000002';
const sessionA = '40000000-0000-4000-8000-000000000001';
const sessionB = '40000000-0000-4000-8000-000000000002';

function contextFor(token: string, organizationId: string | null = organizationA) {
  const request = {
    headers: {
      authorization: `Bearer ${token}`,
      ...(organizationId ? { 'x-organization-id': organizationId } : {}),
    },
  } as Record<string, unknown>;
  const context = {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

function membership(organizationId: string, userId = profileA) {
  return {
    id: `membership-${organizationId}-${userId}`,
    organizationId,
    organization: { legalName: `Escritório ${organizationId}`, tradeName: null },
    userId,
    clientId: null,
    clientOrganizationId: null,
    clientDeletedAt: null,
    roles: [
      {
        organizationId,
        role: {
          organizationId,
          key: 'administrator',
          permissions: [
            { permission: { resource: 'clients', action: 'view' } },
            { permission: { resource: 'clients', action: 'view' } },
          ],
        },
      },
    ],
  };
}

type Membership = ReturnType<typeof membership>;

function grant(row: Membership) {
  return { membership_id: row.id };
}

function fixture(discover = false) {
  const authorization = vi.fn().mockResolvedValue([grant(membership(organizationA))]);
  const findMany = vi.fn().mockResolvedValue([membership(organizationA)]);
  const guard = new AuthenticationGuard(
    {
      getAllAndOverride: vi.fn((key: string) => key === DISCOVER_ORGANIZATIONS_KEY && discover),
    } as never,
    {
      get: (key: string) => (key === 'SUPABASE_URL' ? 'https://example.supabase.co' : 'anon'),
    } as never,
    {
      $queryRaw: (...args: [unknown, ...unknown[]]) =>
        Array.isArray(args[0]) ? authorization(...args) : findMany(...args),
    } as never,
  );
  return { authorization, findMany, guard };
}

beforeEach(() => {
  vi.resetAllMocks();
  auth.getClaims.mockResolvedValue({ data: { claims: { sub: profileA, session_id: sessionA } } });
});

describe('AuthenticationGuard', () => {
  it('valida claims, consulta a sessão persistida e resolve o ator sem getUser remoto', async () => {
    const { guard, authorization } = fixture();
    const { context, request } = contextFor('valid-token');
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(auth.getClaims).toHaveBeenCalledWith('valid-token');
    expect(auth.getUser).not.toHaveBeenCalled();
    expect(authorization).toHaveBeenCalledWith(
      expect.any(Array),
      profileA,
      sessionA,
      organizationA,
      2,
    );
    expect(request.actor).toEqual(
      expect.objectContaining({
        profileId: profileA,
        organizationId: organizationA,
        sessionId: sessionA,
        permissions: ['clients:view'],
      }),
    );
  });

  it.each([null, 'malformed'])('não consulta o banco para sessão inválida: %s', async (session) => {
    auth.getClaims.mockResolvedValue({ data: { claims: { sub: profileA, session_id: session } } });
    const { guard, authorization } = fixture();
    await expect(guard.canActivate(contextFor('invalid').context)).rejects.toMatchObject({
      status: 401,
    });
    expect(authorization).not.toHaveBeenCalled();
  });

  it('rejeita um cabeçalho de organização malformado antes da consulta', async () => {
    const { guard, authorization } = fixture();
    await expect(guard.canActivate(contextFor('valid', 'invalid').context)).rejects.toMatchObject({
      status: 401,
    });
    expect(authorization).not.toHaveBeenCalled();
  });

  it('compartilha apenas a leitura concorrente de papéis após validar cada sessão', async () => {
    auth.getClaims.mockImplementation(async (token: string) => ({
      data: { claims: { sub: profileA, session_id: token === 'token-a' ? sessionA : sessionB } },
    }));
    const { guard, authorization, findMany } = fixture();
    let resolveLookup!: (value: Membership[]) => void;
    findMany.mockReturnValueOnce(
      new Promise<Membership[]>((resolve) => {
        resolveLookup = resolve;
      }),
    );

    const first = guard.canActivate(contextFor('token-a').context);
    const second = guard.canActivate(contextFor('token-b').context);
    await vi.waitFor(() => expect(authorization).toHaveBeenCalledTimes(2));
    resolveLookup([membership(organizationA)]);
    await expect(Promise.all([first, second])).resolves.toEqual([true, true]);
    expect(findMany).toHaveBeenCalledOnce();
    await expect(guard.canActivate(contextFor('token-c').context)).resolves.toBe(true);
    expect(findMany).toHaveBeenCalledTimes(2);
  });

  it('não compartilha papéis entre organizações', async () => {
    const { guard, authorization, findMany } = fixture();
    const rowB = membership(organizationB);
    authorization.mockResolvedValueOnce([grant(membership(organizationA))]);
    authorization.mockResolvedValueOnce([grant(rowB)]);
    findMany.mockResolvedValueOnce([membership(organizationA)]);
    findMany.mockResolvedValueOnce([rowB]);
    const first = contextFor('token-a', organizationA);
    const second = contextFor('token-b', organizationB);

    await expect(
      Promise.all([guard.canActivate(first.context), guard.canActivate(second.context)]),
    ).resolves.toEqual([true, true]);
    expect(authorization.mock.calls.map(([, , , org]) => org)).toEqual([
      organizationA,
      organizationB,
    ]);
    expect(findMany.mock.calls.map(([query]) => query.values.slice(1))).toEqual([
      [membership(organizationA).id],
      [rowB.id],
    ]);
  });

  it('isola perfis e sabe bloquear um vínculo que deixou de ser ativo', async () => {
    auth.getClaims.mockImplementation(async (token: string) => ({
      data: { claims: { sub: token, session_id: token === profileA ? sessionA : sessionB } },
    }));
    const { guard, authorization, findMany } = fixture();
    const first = contextFor(profileA);
    const second = contextFor(profileB);
    authorization.mockResolvedValueOnce([grant(membership(organizationA))]);
    authorization.mockResolvedValueOnce([grant(membership(organizationA, profileB))]);
    findMany.mockResolvedValueOnce([membership(organizationA)]);
    findMany.mockResolvedValueOnce([membership(organizationA, profileB)]);
    await expect(
      Promise.all([guard.canActivate(first.context), guard.canActivate(second.context)]),
    ).resolves.toEqual([true, true]);
    expect(first.request.actor).toMatchObject({ userId: profileA });
    expect(second.request.actor).toMatchObject({ userId: profileB });
    authorization.mockResolvedValueOnce([]);
    await expect(guard.canActivate(contextFor(profileA).context)).rejects.toMatchObject({
      status: 401,
    });
    expect(findMany).toHaveBeenCalledTimes(2);
  });

  it('não deixa uma leitura de papéis em curso liberar uma sessão após suspensão', async () => {
    const { guard, authorization, findMany } = fixture();
    let resolveLookup!: (value: Membership[]) => void;
    findMany.mockReturnValueOnce(
      new Promise<Membership[]>((resolve) => {
        resolveLookup = resolve;
      }),
    );
    const inFlight = guard.canActivate(contextFor('before-suspension').context);
    await vi.waitFor(() => expect(findMany).toHaveBeenCalledOnce());
    authorization.mockResolvedValueOnce([]);
    await expect(guard.canActivate(contextFor('after-suspension').context)).rejects.toMatchObject({
      status: 401,
    });
    resolveLookup([membership(organizationA)]);
    await expect(inFlight).resolves.toBe(true);
    expect(findMany).toHaveBeenCalledOnce();
  });

  it('usa a sessão original após refresh e diferencia login posterior à reativação', async () => {
    const { guard, authorization, findMany } = fixture();
    auth.getClaims.mockImplementation(async (token: string) => ({
      data: {
        claims: {
          sub: profileA,
          session_id: token === 'new-login' ? sessionB : sessionA,
          iat: token === 'old-token' ? 10 : 100,
        },
      },
    }));
    const first = membership(organizationA);
    authorization.mockResolvedValueOnce([grant(first)]);
    authorization.mockResolvedValueOnce([]);
    authorization.mockResolvedValueOnce([]);
    authorization.mockResolvedValueOnce([grant(first)]);

    await expect(guard.canActivate(contextFor('old-token').context)).resolves.toBe(true);
    await expect(guard.canActivate(contextFor('old-token').context)).rejects.toMatchObject({
      status: 401,
    });
    await expect(guard.canActivate(contextFor('refreshed-token').context)).rejects.toMatchObject({
      status: 401,
    });
    await expect(guard.canActivate(contextFor('new-login').context)).resolves.toBe(true);
    expect(authorization.mock.calls.map(([, , session]) => session)).toEqual([
      sessionA,
      sessionA,
      sessionA,
      sessionB,
    ]);
    expect(findMany).toHaveBeenCalledTimes(2);
  });

  it('pede seleção explícita quando a sessão tem mais de um vínculo elegível', async () => {
    const { guard, authorization, findMany } = fixture();
    authorization.mockResolvedValueOnce([
      grant(membership(organizationA)),
      grant(membership(organizationB)),
    ]);
    await expect(guard.canActivate(contextFor('valid', null).context)).rejects.toThrow(
      'Selecione uma organização válida',
    );
    expect(findMany).not.toHaveBeenCalled();
  });

  it('descobre vínculos da sessão mesmo com organização selecionada revogada', async () => {
    const { guard, authorization, findMany } = fixture(true);
    const active = membership(organizationB);
    const invalidBinding = membership('50000000-0000-4000-8000-000000000001');
    invalidBinding.roles[0]!.role.key = 'client';
    authorization.mockResolvedValueOnce([grant(active), grant(invalidBinding)]);
    findMany.mockResolvedValueOnce([active, invalidBinding]);

    const { context, request } = contextFor('valid', organizationA);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(authorization).toHaveBeenCalledWith(expect.any(Array), profileA, sessionA, null, null);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        values: [profileA, active.id, invalidBinding.id],
      }),
    );
    expect(request.organizationChoices).toEqual([
      { id: organizationB, name: active.organization.legalName },
    ]);
  });

  it('não descobre organizações sem sessão validada para os vínculos', async () => {
    const { guard, authorization, findMany } = fixture(true);
    authorization.mockResolvedValueOnce([]);
    const { context, request } = contextFor('old-token', 'stale-org');
    await expect(guard.canActivate(context)).rejects.toMatchObject({ status: 401 });
    expect(findMany).not.toHaveBeenCalled();
    expect(request.organizationChoices).toBeUndefined();
  });

  it('não reaproveita uma leitura com falha de conexão', async () => {
    const { guard, findMany } = fixture();
    findMany.mockRejectedValueOnce(new Error('Connection failed'));
    await expect(guard.canActivate(contextFor('token-a').context)).rejects.toThrow(
      'Connection failed',
    );
    await expect(guard.canActivate(contextFor('token-a').context)).resolves.toBe(true);
    expect(findMany).toHaveBeenCalledTimes(2);
  });
});
