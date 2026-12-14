import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedActor } from '@livio/shared';
import { AuthController } from './auth.controller';
import type { OrganizationDiscoveryRequest } from './discover-organizations.decorator';

describe('AuthController organization discovery', () => {
  it('returns only options selected by the authentication guard', () => {
    const controller = new AuthController({} as never);
    const request = {
      organizationChoices: [{ id: 'office-a', name: 'Escritório A' }],
    } as OrganizationDiscoveryRequest;
    expect(controller.organizations(request)).toEqual({ items: request.organizationChoices });
    expect(() => controller.organizations({} as OrganizationDiscoveryRequest)).toThrow(
      'Sessão não verificada',
    );
  });

  it('reuses authenticatedSessionSummary in /auth/me without querying Prisma again', async () => {
    const findUniqueOrThrow = vi.fn();
    const controller = new AuthController({ organizationMember: { findUniqueOrThrow } } as never);
    const actor: AuthenticatedActor = {
      profileId: '00000000-0000-4000-8000-000000000001',
      membershipId: '00000000-0000-4000-8000-000000000002',
      userId: '00000000-0000-4000-8000-000000000003',
      organizationId: '00000000-0000-4000-8000-000000000004',
      permissions: ['clients:view'],
      isAdministrator: false,
    };
    const request = {
      authenticatedSessionSummary: {
        fullName: 'Secretaria QA',
        email: 'secretaria@example.test',
        organizationName: 'Escritório QA',
        organizationSlug: 'escritorio-qa',
      },
    } as OrganizationDiscoveryRequest;

    const result = await controller.me(actor, request);

    expect(findUniqueOrThrow).not.toHaveBeenCalled();
    expect(result.user.name).toBe('Secretaria QA');
    expect(result.organization.slug).toBe('escritorio-qa');
  });
});

describe('AuthController access history', () => {
  it('records each authenticated session once and updates the last login time', async () => {
    const prisma = {
      activityEvent: {
        createMany: vi.fn().mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 }),
      },
      user: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      $transaction: vi.fn(),
    };
    prisma.$transaction.mockImplementation(async (operation: (target: typeof prisma) => unknown) =>
      operation(prisma),
    );
    const controller = new AuthController(prisma as never);
    const actor: AuthenticatedActor = {
      userId: '11111111-1111-4111-8111-111111111111',
      organizationId: '22222222-2222-4222-8222-222222222222',
      sessionId: '33333333-3333-4333-8333-333333333333',
      permissions: [],
    };

    await controller.recordAccess(actor);
    const firstEvent = prisma.activityEvent.createMany.mock.calls[0]?.[0];
    await controller.recordAccess(actor);
    const secondEvent = prisma.activityEvent.createMany.mock.calls[1]?.[0];

    expect(firstEvent.data[0].id).toBe(secondEvent.data[0].id);
    expect(firstEvent.data[0].type).toBe('SYSTEM_ACCESS');
    expect(firstEvent.data[0].actorUserId).toBe(actor.userId);
    expect(prisma.user.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: actor.userId,
        organizationId: actor.organizationId,
        OR: [{ lastLoginAt: null }, { lastLoginAt: { lt: firstEvent.data[0].occurredAt } }],
      },
      data: { lastLoginAt: firstEvent.data[0].occurredAt },
    });
  });
});
