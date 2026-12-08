import { createHash } from 'node:crypto';
import { Prisma, type CalendarEvent } from '@livio/db';
import type { AuthenticatedActor } from '@livio/shared';
import type { PrismaService } from '../prisma/prisma.service';
import { projectOccurrences } from '../work/calendar-recurrence';

const day = 86_400_000;

function reminderId(eventId: string, original: string, startsAt: Date, minutes: number) {
  const hex = createHash('sha256')
    .update(`calendar-hearing:${eventId}:${original}:${startsAt.toISOString()}:${minutes}`)
    .digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export async function queueRecurringHearingReminders(
  transaction: Prisma.TransactionClient,
  event: CalendarEvent,
  now: Date,
  after: Date,
) {
  if (event.status !== 'SCHEDULED') return;
  const rows: Prisma.NotificationCreateManyInput[] = [];
  for (const occurrence of projectOccurrences(event, now, new Date(now.getTime() + 8 * day))) {
    if (
      occurrence.type !== 'HEARING' ||
      occurrence.status !== 'SCHEDULED' ||
      occurrence.recurrence.paused
    )
      continue;
    if (occurrence.startsAt <= now) continue;
    for (const minutesBefore of new Set(occurrence.reminderMinutes)) {
      const scheduledAt = new Date(occurrence.startsAt.getTime() - minutesBefore * 60_000);
      if (scheduledAt <= after) continue;
      const originalStartsAt = occurrence.recurrence.originalStartsAt;
      rows.push({
        id: reminderId(event.id, originalStartsAt, occurrence.startsAt, minutesBefore),
        organizationId: event.organizationId,
        userId: event.createdById,
        channel: 'IN_APP',
        status: 'PENDING',
        title: `Audiência em ${minutesBefore} min`,
        body: occurrence.title,
        link: `calendar:event:${event.id}`,
        metadata: {
          source: 'HEARING_REMINDER',
          eventId: event.id,
          ...(event.clientId ? { clientId: event.clientId } : {}),
          originalStartsAt,
          minutesBefore,
          startsAt: occurrence.startsAt.toISOString(),
        },
        scheduledAt,
      });
    }
  }
  if (!rows.length) return;
  // A series persisted before this version may already have a random-ID alert for its anchor.
  const existing = await transaction.notification.findMany({
    where: {
      organizationId: event.organizationId,
      userId: event.createdById,
      AND: [
        { metadata: { path: ['source'], equals: 'HEARING_REMINDER' } },
        { metadata: { path: ['eventId'], equals: event.id } },
        { scheduledAt: { gt: after, lte: new Date(now.getTime() + 8 * day) } },
      ],
    },
    select: { scheduledAt: true, metadata: true },
  });
  const alertKey = (
    metadata: Prisma.JsonValue | undefined,
    scheduledAt: Date | string | null | undefined,
  ) => {
    if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata) || !scheduledAt)
      return undefined;
    return `${metadata.originalStartsAt ?? metadata.startsAt}:${metadata.startsAt}:${metadata.minutesBefore}:${new Date(scheduledAt).toISOString()}`;
  };
  const alreadyQueued = new Set(
    existing.map((alert) => alertKey(alert.metadata, alert.scheduledAt)),
  );
  const pending = rows.filter(
    (row) => !alreadyQueued.has(alertKey(row.metadata as Prisma.JsonValue, row.scheduledAt)),
  );
  if (pending.length)
    await transaction.notification.createMany({ data: pending, skipDuplicates: true });
}

export async function extendRecurringHearingReminders(
  prisma: PrismaService,
  now: Date,
  actor?: AuthenticatedActor,
) {
  // Scan in batches. Mutations and scheduling lock the same series before touching its alerts.
  let cursor: string | undefined;
  while (true) {
    const batch: { id: string; organizationId: string }[] = await prisma.calendarEvent.findMany({
      where: {
        status: 'SCHEDULED',
        recurrenceRule: { not: null },
        startsAt: { lt: new Date(now.getTime() + 8 * day) },
        OR: [{ type: 'HEARING' }, { recurrenceState: { not: Prisma.DbNull } }],
        organization: { status: 'ACTIVE' },
        ...(actor ? { organizationId: actor.organizationId, createdById: actor.userId } : {}),
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: { id: true, organizationId: true },
      orderBy: { id: 'asc' },
      take: 100,
    });
    for (const { id, organizationId } of batch) {
      await prisma.$transaction(async (transaction) => {
        await transaction.$queryRaw`SELECT id FROM calendar_events WHERE id = ${id}::uuid AND organization_id = ${organizationId}::uuid FOR UPDATE`;
        const event = await transaction.calendarEvent.findFirst({ where: { id, organizationId } });
        if (!event?.recurrenceRule || (actor && event.createdById !== actor.userId)) return;
        const after = new Date(Math.max(now.getTime() - day, event.updatedAt.getTime()));
        await queueRecurringHearingReminders(transaction, event, now, after);
      });
    }
    if (batch.length < 100) return;
    cursor = batch[batch.length - 1]!.id;
  }
}
