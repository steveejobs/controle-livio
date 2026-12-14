import type { AuthenticatedActor } from '@livio/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import webPush from 'web-push';
import { PushNotificationsService } from './push-notifications.service';

vi.mock('web-push', () => ({ default: { sendNotification: vi.fn() } }));

const actor: AuthenticatedActor = {
  userId: 'user-a',
  sessionId: 'session-a',
  organizationId: 'org-a',
  permissions: ['notifications:update'],
};

const vapidValues = {
  VAPID_PUBLIC_KEY: 'public-vapid-key-that-is-long-enough',
  VAPID_PRIVATE_KEY: 'private-vapid-key-that-is-long-enough',
  VAPID_SUBJECT: 'mailto:suporte@example.com',
};

function serviceWith(prisma: Record<string, unknown>, values = vapidValues) {
  const config = { get: vi.fn((key: keyof typeof values) => values[key]) };
  return new PushNotificationsService(prisma as never, config as never);
}

const subscription = {
  endpoint: 'https://fcm.googleapis.com/device-a',
  keys: {
    p256dh: 'abcdefghijklmnopqrstuvwxyz123456',
    auth: 'abcdefghijklmnopqrstuvwxyz123456',
  },
};

function registrationWith(created: number, renewed: number) {
  const createMany = vi.fn().mockResolvedValue({ count: created });
  const updateMany = vi.fn().mockResolvedValue({ count: renewed });
  const transaction = { webPushSubscription: { createMany, updateMany } };
  const service = serviceWith({
    $transaction: (callback: (client: typeof transaction) => unknown) => callback(transaction),
  });
  return { service, createMany, updateMany };
}

describe('PushNotificationsService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the public key and only subscriptions belonging to the current user', async () => {
    const findMany = vi
      .fn()
      .mockResolvedValue([{ endpoint: 'https://fcm.googleapis.com/device-a' }]);
    const service = serviceWith({ webPushSubscription: { findMany } });

    await expect(service.publicConfig(actor)).resolves.toEqual({
      enabled: true,
      publicKey: vapidValues.VAPID_PUBLIC_KEY,
      subscriptions: ['https://fcm.googleapis.com/device-a'],
    });
    expect(findMany).toHaveBeenCalledWith({
      where: { organizationId: 'org-a', userId: 'user-a' },
      select: { endpoint: true },
    });
  });

  it('binds a device subscription to the authenticated account and organization', async () => {
    const { service, createMany, updateMany } = registrationWith(1, 0);

    await expect(service.subscribe(actor, subscription)).resolves.toEqual({ enabled: true });
    expect(createMany).toHaveBeenCalledWith({
      data: {
        organizationId: actor.organizationId,
        userId: actor.userId,
        endpoint: subscription.endpoint,
        ...subscription.keys,
      },
      skipDuplicates: true,
    });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('renews keys without changing the organization or account of the subscription', async () => {
    const { service, updateMany } = registrationWith(0, 1);

    await expect(service.subscribe(actor, subscription)).resolves.toEqual({ enabled: true });
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        organizationId: actor.organizationId,
        userId: actor.userId,
        endpoint: subscription.endpoint,
      },
      data: subscription.keys,
    });
  });

  it('rejects an endpoint conflict outside the authenticated ownership scope', async () => {
    const { service, updateMany } = registrationWith(0, 0);

    await expect(service.subscribe(actor, subscription)).rejects.toMatchObject({ status: 409 });
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        organizationId: actor.organizationId,
        userId: actor.userId,
        endpoint: subscription.endpoint,
      },
      data: subscription.keys,
    });
  });

  it('sends generic notifications only to subscriptions in the target organization', async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: 'subscription-a',
        organizationId: 'org-a',
        userId: 'user-a',
        endpoint: 'https://fcm.googleapis.com/device-a',
        p256dh: 'public-key',
        auth: 'auth-secret',
      },
    ]);
    vi.mocked(webPush.sendNotification).mockResolvedValue({ statusCode: 201 } as never);
    const service = serviceWith({ webPushSubscription: { findMany, deleteMany: vi.fn() } });

    await expect(
      service.notifyUsers('org-a', ['user-a', 'user-a'], {
        title: 'Novo alerta financeiro',
        body: 'Entre no Lívio para conferir os vencimentos.',
      }),
    ).resolves.toEqual({ sent: 1 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: 'org-a', userId: { in: ['user-a'] } }),
      }),
    );
    const payload = JSON.parse(vi.mocked(webPush.sendNotification).mock.calls[0]![1]!) as {
      body: string;
    };
    expect(payload.body).not.toContain('CPF');
  });

  it('rechecks active membership and current notification authorization before querying devices', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const service = serviceWith({ webPushSubscription: { findMany } });
    await expect(
      service.notifyUsers('org-a', ['user-a'], {
        title: 'Aviso',
        body: 'Abra o Lívio.',
      }),
    ).resolves.toEqual({ sent: 0 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: 'org-a',
          userId: { in: ['user-a'] },
          organization: { status: 'ACTIVE' },
          user: {
            organizationId: 'org-a',
            status: 'ACTIVE',
            deletedAt: null,
            membership: {
              is: {
                organizationId: 'org-a',
                status: 'ACTIVE',
                OR: [
                  {
                    clientId: { not: null },
                    client: { is: { organizationId: 'org-a', deletedAt: null } },
                  },
                  {
                    clientId: null,
                    OR: [
                      { roles: { none: { role: { key: 'client' } } } },
                      {
                        roles: {
                          some: {
                            role: {
                              key: { in: ['administrator', 'lawyer', 'secretary', 'finance'] },
                            },
                          },
                        },
                      },
                    ],
                  },
                ],
                roles: {
                  every: { organizationId: 'org-a', role: { organizationId: 'org-a' } },
                  some: {
                    organizationId: 'org-a',
                    role: {
                      organizationId: 'org-a',
                      permissions: {
                        some: {
                          organizationId: 'org-a',
                          permission: {
                            organizationId: 'org-a',
                            resource: 'notifications',
                            action: 'update',
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    );
    expect(webPush.sendNotification).not.toHaveBeenCalled();
  });

  it('removes expired endpoints and contains push-provider failures', async () => {
    const subscription = {
      id: 'subscription-a',
      organizationId: 'org-a',
      userId: 'user-a',
      endpoint: 'https://fcm.googleapis.com/device-a',
      p256dh: 'public-key',
      auth: 'auth-secret',
    };
    const deleteMany = vi.fn().mockResolvedValue({ count: 1 });
    vi.mocked(webPush.sendNotification).mockRejectedValue({ statusCode: 410 });
    const service = serviceWith({
      webPushSubscription: { findMany: vi.fn().mockResolvedValue([subscription]), deleteMany },
    });

    await expect(
      service.notifyUsers('org-a', ['user-a'], { title: 'Aviso', body: 'Abra o Lívio.' }),
    ).resolves.toEqual({ sent: 0 });
    expect(deleteMany).toHaveBeenCalledWith({
      where: { id: 'subscription-a', organizationId: 'org-a', userId: 'user-a' },
    });

    const failingService = serviceWith({
      webPushSubscription: {
        findMany: vi.fn().mockRejectedValue(new Error('database unavailable')),
      },
    });
    await expect(
      failingService.notifyUsers('org-a', ['user-a'], { title: 'Aviso', body: 'Abra o Lívio.' }),
    ).resolves.toEqual({ sent: 0 });
  });
});
