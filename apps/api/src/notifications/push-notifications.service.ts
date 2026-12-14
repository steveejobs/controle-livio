import { randomUUID } from 'node:crypto';
import { Injectable, Logger, ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@livio/db';
import type { ApiEnvironment, AuthenticatedActor } from '@livio/shared';
import webPush from 'web-push';
import { professionalRoleKeys } from '../auth/client-scope';
import { PrismaService } from '../prisma/prisma.service';
import type { PushSubscriptionInput } from './push.schemas';

export type PushPresentation = {
  title: string;
  body: string;
};

export function pushRecipientScope(
  organizationId: string,
  userIds: readonly string[],
): Prisma.WebPushSubscriptionWhereInput {
  return {
    organizationId,
    userId: { in: [...new Set(userIds)] },
    organization: { status: 'ACTIVE' },
    user: {
      organizationId,
      status: 'ACTIVE',
      deletedAt: null,
      membership: {
        is: {
          organizationId,
          status: 'ACTIVE',
          OR: [
            {
              clientId: { not: null },
              client: { is: { organizationId, deletedAt: null } },
            },
            {
              clientId: null,
              OR: [
                { roles: { none: { role: { key: 'client' } } } },
                { roles: { some: { role: { key: { in: [...professionalRoleKeys] } } } } },
              ],
            },
          ],
          roles: {
            every: { organizationId, role: { organizationId } },
            some: {
              organizationId,
              role: {
                organizationId,
                permissions: {
                  some: {
                    organizationId,
                    permission: {
                      organizationId,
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
  };
}

@Injectable()
export class PushNotificationsService {
  private readonly logger = new Logger(PushNotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<ApiEnvironment, true>,
  ) {}

  async publicConfig(actor: AuthenticatedActor) {
    const vapid = this.vapidConfiguration();
    const subscriptions = await this.prisma.webPushSubscription.findMany({
      where: { organizationId: actor.organizationId, userId: actor.userId },
      select: { endpoint: true },
    });
    return {
      enabled: Boolean(vapid),
      ...(vapid ? { publicKey: vapid.publicKey } : {}),
      subscriptions: subscriptions.map(({ endpoint }) => endpoint),
    };
  }

  async subscribe(actor: AuthenticatedActor, input: PushSubscriptionInput) {
    if (!this.vapidConfiguration())
      throw new ConflictException('As notificações deste navegador ainda não estão configuradas');

    const owner = {
      organizationId: actor.organizationId,
      userId: actor.userId,
      endpoint: input.endpoint,
    };
    const keys = { p256dh: input.keys.p256dh, auth: input.keys.auth };
    await this.prisma.$transaction(async (transaction) => {
      const created = await transaction.webPushSubscription.createMany({
        data: { ...owner, ...keys },
        skipDuplicates: true,
      });
      if (created.count) return;

      const renewed = await transaction.webPushSubscription.updateMany({
        where: owner,
        data: keys,
      });
      if (!renewed.count)
        throw new ConflictException('Este dispositivo já está vinculado a outra conta');
    });
    return { enabled: true };
  }

  async unsubscribe(actor: AuthenticatedActor, endpoint: string) {
    await this.prisma.webPushSubscription.deleteMany({
      where: { organizationId: actor.organizationId, userId: actor.userId, endpoint },
    });
    return { enabled: false };
  }

  async test(actor: AuthenticatedActor) {
    if (!this.vapidConfiguration())
      throw new ConflictException('As notificações ainda não foram configuradas');
    const result = await this.notifyUsers(actor.organizationId, [actor.userId], {
      title: 'Notificação de teste do Lívio',
      body: 'Se você recebeu este aviso, as notificações estão ativas neste dispositivo.',
    });
    if (!result.sent)
      throw new ServiceUnavailableException('Não foi possível entregar a notificação de teste');
    return result;
  }

  async notifyUsers(
    organizationId: string,
    userIds: readonly string[],
    presentation: PushPresentation,
  ) {
    try {
      const vapid = this.vapidConfiguration();
      if (!vapid || !userIds.length) return { sent: 0 };

      const subscriptions = await this.prisma.webPushSubscription.findMany({
        where: pushRecipientScope(organizationId, userIds),
        select: {
          id: true,
          organizationId: true,
          userId: true,
          endpoint: true,
          p256dh: true,
          auth: true,
        },
      });
      const payload = JSON.stringify({
        id: randomUUID(),
        title: presentation.title.slice(0, 80),
        body: presentation.body.slice(0, 160),
        url: '/',
      });
      let sent = 0;
      await Promise.all(
        subscriptions.map(async (subscription) => {
          try {
            await webPush.sendNotification(
              {
                endpoint: subscription.endpoint,
                keys: { p256dh: subscription.p256dh, auth: subscription.auth },
              },
              payload,
              {
                vapidDetails: vapid,
                TTL: 60 * 60,
                urgency: 'high',
                timeout: 4_000,
              },
            );
            sent += 1;
          } catch (error) {
            const statusCode = (error as { statusCode?: number }).statusCode;
            if (statusCode === 404 || statusCode === 410) {
              try {
                await this.prisma.webPushSubscription.deleteMany({
                  where: { id: subscription.id, organizationId, userId: subscription.userId },
                });
              } catch {
                this.logger.warn('Could not remove an expired push subscription');
              }
              return;
            }
            this.logger.warn(
              `Push notification delivery failed (status ${statusCode ?? 'unknown'})`,
            );
          }
        }),
      );
      return { sent };
    } catch (error) {
      this.logger.warn(
        `Push notification delivery could not be prepared (${error instanceof Error ? error.name : 'unknown error'})`,
      );
      return { sent: 0 };
    }
  }

  private vapidConfiguration() {
    const publicKey = this.config.get('VAPID_PUBLIC_KEY', { infer: true });
    const privateKey = this.config.get('VAPID_PRIVATE_KEY', { infer: true });
    const subject = this.config.get('VAPID_SUBJECT', { infer: true });
    if (!publicKey || !privateKey || !subject) return undefined;
    return { publicKey, privateKey, subject };
  }
}
