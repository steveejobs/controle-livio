import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type CalendarEvent } from '@livio/db';
import type { AuthenticatedActor } from '@livio/shared';
import { AuditService } from '../common/audit.service';
import { pageResult, pageWindow, type PaginationInput } from '../common/schemas';
import {
  DEFAULT_HEARING_REMINDERS,
  scheduleHearingReminders,
} from '../notifications/hearing-reminders';
import { queueRecurringHearingReminders } from '../notifications/recurring-hearing-reminders';
import { PrismaService } from '../prisma/prisma.service';
import {
  findOccurrence,
  isSeriesPaused,
  parseRecurrence,
  projectOccurrences,
  readSeriesState,
  recurrenceForFuture,
  seriesDate,
} from './calendar-recurrence';
import type {
  CalendarEventInput,
  CalendarOccurrenceInput,
  CalendarSeriesAction,
  CalendarWindow,
  ClientMessageInput,
  CreateTaskInput,
  InternalNoteInput,
  TaskCommentInput,
  TaskListQuery,
  TaskReminderInput,
  UpdateCalendarEventInput,
  UpdateTaskInput,
} from './work.schemas';

function calendarResponse<T extends { recurrenceState?: unknown }>(event: T) {
  const response = { ...event };
  delete response.recurrenceState;
  return response;
}

function assertRecurrenceEnd(rule: string | null | undefined, startsAt: Date, timezone: string) {
  const until = parseRecurrence(rule)?.until;
  if (until && until < seriesDate(startsAt, timezone))
    throw new BadRequestException('A data final da repetição deve incluir o primeiro compromisso');
}

@Injectable()
export class WorkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async createInternalNote(actor: AuthenticatedActor, input: InternalNoteInput) {
    await this.assertLinks(actor.organizationId, input.clientId, input.matterId);
    return this.prisma.$transaction(async (transaction) => {
      const note = await transaction.internalNote.create({
        data: {
          organizationId: actor.organizationId,
          body: input.body,
          confidential: true,
          createdById: actor.userId,
          ...(input.clientId ? { clientId: input.clientId } : {}),
          ...(input.matterId ? { matterId: input.matterId } : {}),
        },
      });
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'CREATE',
        resource: 'internal_note',
        resourceId: note.id,
        metadata: { clientId: input.clientId, matterId: input.matterId },
      });
      return note;
    });
  }

  listInternalNotes(actor: AuthenticatedActor, clientId?: string, matterId?: string) {
    return this.prisma.internalNote.findMany({
      where: {
        organizationId: actor.organizationId,
        deletedAt: null,
        ...(clientId ? { clientId } : {}),
        ...(matterId ? { matterId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async createClientMessage(actor: AuthenticatedActor, input: ClientMessageInput) {
    if (actor.clientId && actor.clientId !== input.clientId)
      throw new ForbiddenException('Cliente fora do escopo da sessão');
    await this.assertLinks(actor.organizationId, input.clientId, input.matterId);
    return this.prisma.$transaction(async (transaction) => {
      const message = await transaction.clientMessage.create({
        data: {
          organizationId: actor.organizationId,
          clientId: input.clientId,
          body: input.body,
          createdById: actor.userId,
          ...(input.matterId ? { matterId: input.matterId } : {}),
        },
      });
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'CREATE',
        resource: 'client_message',
        resourceId: message.id,
        metadata: { clientId: input.clientId, matterId: input.matterId },
      });
      return message;
    });
  }

  listClientMessages(actor: AuthenticatedActor, clientId?: string, matterId?: string) {
    return this.prisma.clientMessage.findMany({
      where: {
        organizationId: actor.organizationId,
        deletedAt: null,
        ...(actor.clientId ? { clientId: actor.clientId } : clientId ? { clientId } : {}),
        ...(matterId ? { matterId } : {}),
      },
      orderBy: { publishedAt: 'desc' },
      take: 100,
    });
  }

  async createTask(actor: AuthenticatedActor, input: CreateTaskInput) {
    await this.assertLinks(actor.organizationId, input.clientId, input.matterId, input.assigneeId);
    return this.prisma.$transaction(async (transaction) => {
      const task = await transaction.task.create({
        data: {
          organizationId: actor.organizationId,
          title: input.title,
          status: input.status,
          priority: input.priority,
          createdById: actor.userId,
          ...(input.description ? { description: input.description } : {}),
          ...(input.clientId ? { clientId: input.clientId } : {}),
          ...(input.matterId ? { matterId: input.matterId } : {}),
          ...(input.assigneeId ? { assigneeId: input.assigneeId } : {}),
          ...(input.dueAt ? { dueAt: input.dueAt } : {}),
          ...(input.status === 'COMPLETED' ? { completedAt: new Date() } : {}),
        },
      });
      await transaction.taskHistory.create({
        data: {
          organizationId: actor.organizationId,
          taskId: task.id,
          actorUserId: actor.userId,
          action: 'CREATE',
          after: task,
        },
      });
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'CREATE',
        resource: 'task',
        resourceId: task.id,
        after: task,
      });
      return task;
    });
  }

  listTaskResponsibles(actor: AuthenticatedActor) {
    if (actor.clientId) throw new ForbiddenException('Operação restrita à equipe');
    return this.prisma.user.findMany({
      where: {
        organizationId: actor.organizationId,
        status: 'ACTIVE',
        clientId: null,
        deletedAt: null,
      },
      select: { id: true, fullName: true },
      orderBy: { fullName: 'asc' },
    });
  }

  listTasks(actor: AuthenticatedActor, query: TaskListQuery = {}) {
    return this.prisma.task.findMany({
      where: {
        organizationId: actor.organizationId,
        deletedAt: null,
        ...(actor.clientId ? { clientId: actor.clientId } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.priority ? { priority: query.priority } : {}),
      },
      include: { reminders: { where: { status: 'PENDING' } } },
      orderBy: [{ dueAt: 'asc' }, { priority: 'desc' }],
      take: 250,
    });
  }

  async updateTask(actor: AuthenticatedActor, id: string, input: UpdateTaskInput) {
    const before = await this.prisma.task.findFirst({
      where: { id, organizationId: actor.organizationId, deletedAt: null },
    });
    if (!before) throw new NotFoundException('Tarefa não encontrada');
    await this.assertLinks(actor.organizationId, input.clientId, input.matterId, input.assigneeId);
    return this.prisma.$transaction(async (transaction) => {
      const task = await transaction.task.update({
        where: { id },
        data: {
          ...input,
          ...(input.status === 'COMPLETED' && before.status !== 'COMPLETED'
            ? { completedAt: new Date() }
            : input.status && input.status !== 'COMPLETED'
              ? { completedAt: null }
              : {}),
        },
      });
      await transaction.taskHistory.create({
        data: {
          organizationId: actor.organizationId,
          taskId: id,
          actorUserId: actor.userId,
          action: 'UPDATE',
          before,
          after: task,
        },
      });
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'UPDATE',
        resource: 'task',
        resourceId: id,
        before,
        after: task,
      });
      return task;
    });
  }

  async addTaskComment(actor: AuthenticatedActor, taskId: string, input: TaskCommentInput) {
    await this.assertTask(actor.organizationId, taskId);
    return this.prisma.$transaction(async (transaction) => {
      const comment = await transaction.taskComment.create({
        data: {
          organizationId: actor.organizationId,
          taskId,
          body: input.body,
          createdById: actor.userId,
        },
      });
      await transaction.taskHistory.create({
        data: {
          organizationId: actor.organizationId,
          taskId,
          actorUserId: actor.userId,
          action: 'COMMENT',
          after: { commentId: comment.id },
        },
      });
      return comment;
    });
  }

  async listTaskComments(actor: AuthenticatedActor, taskId: string, query: PaginationInput) {
    if (actor.clientId) throw new ForbiddenException('Operação restrita à equipe');
    await this.assertTask(actor.organizationId, taskId);
    const where = {
      organizationId: actor.organizationId,
      taskId,
      task: { deletedAt: null },
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.taskComment.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true, body: true, createdAt: true },
        ...pageWindow(query),
      }),
      this.prisma.taskComment.count({ where }),
    ]);
    return pageResult(items, total, query);
  }

  async addTaskReminder(actor: AuthenticatedActor, taskId: string, input: TaskReminderInput) {
    await this.assertTask(actor.organizationId, taskId);
    return this.prisma.taskReminder.create({
      data: { organizationId: actor.organizationId, taskId, remindAt: input.remindAt },
    });
  }

  async createEvent(actor: AuthenticatedActor, input: CalendarEventInput) {
    this.assertCalendarClient(actor, input.clientId);
    assertRecurrenceEnd(input.recurrenceRule, input.startsAt, input.timezone);
    await this.assertLinks(actor.organizationId, input.clientId, input.matterId);
    return this.prisma.$transaction(async (transaction) => {
      const event = await transaction.calendarEvent.create({
        data: {
          organizationId: actor.organizationId,
          title: input.title,
          type: input.type,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          timezone: input.timezone,
          allDay: input.allDay,
          attendees: input.attendees,
          reminderMinutes: input.reminderMinutes ?? [...DEFAULT_HEARING_REMINDERS],
          createdById: actor.userId,
          ...(input.description ? { description: input.description } : {}),
          ...(input.location ? { location: input.location } : {}),
          ...(input.clientId ? { clientId: input.clientId } : {}),
          ...(input.matterId ? { matterId: input.matterId } : {}),
          ...(input.recurrenceRule ? { recurrenceRule: input.recurrenceRule } : {}),
        },
      });
      if (event.recurrenceRule) {
        const now = new Date();
        await queueRecurringHearingReminders(transaction, event, now, now);
      } else if (event.type === 'HEARING')
        await scheduleHearingReminders(transaction, {
          organizationId: actor.organizationId,
          userId: actor.userId,
          eventId: event.id,
          eventTitle: event.title,
          startsAt: event.startsAt,
          reminderMinutes: input.reminderMinutes,
          ...(input.clientId ? { clientId: input.clientId } : {}),
        });
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'CREATE',
        resource: 'calendar_event',
        resourceId: event.id,
        after: event,
      });
      return calendarResponse(event);
    });
  }

  async listEvents(actor: AuthenticatedActor, window: CalendarWindow = {}) {
    const now = Date.now();
    const from = window.from ? new Date(window.from) : new Date(now - 30 * 86_400_000);
    const to = window.to ? new Date(window.to) : new Date(now + 90 * 86_400_000);
    const tenant = {
      organizationId: actor.organizationId,
      ...(actor.clientId
        ? {
            clientId: actor.clientId,
            OR: [
              { matterId: null },
              {
                matter: {
                  organizationId: actor.organizationId,
                  clientId: actor.clientId,
                  deletedAt: null,
                  confidential: false,
                },
              },
            ],
          }
        : {}),
    };
    const [singleEvents, series] = await Promise.all([
      this.prisma.calendarEvent.findMany({
        where: {
          ...tenant,
          recurrenceRule: null,
          ...(window.from ? { startsAt: { lt: to }, endsAt: { gt: from } } : {}),
        },
        orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        take: 500,
      }),
      this.prisma.calendarEvent.findMany({
        where: { ...tenant, recurrenceRule: { not: null } },
        orderBy: [{ startsAt: 'desc' }, { id: 'asc' }],
        take: 500,
      }),
    ]);
    const recurring = series.flatMap((event) => {
      // Keep historical rows visible if a legacy rule was accepted before semantic validation.
      if (!parseRecurrence(event.recurrenceRule)) {
        return !window.from || (event.startsAt < to && event.endsAt > from)
          ? [calendarResponse(event)]
          : [];
      }
      return projectOccurrences(event, from, to).map(calendarResponse);
    });
    return [...singleEvents.map(calendarResponse), ...recurring]
      .sort((left, right) => left.startsAt.getTime() - right.startsAt.getTime())
      .slice(0, 500);
  }

  async updateEvent(actor: AuthenticatedActor, id: string, input: UpdateCalendarEventInput) {
    if (input.clientId !== undefined) this.assertCalendarClient(actor, input.clientId);
    await this.assertLinks(actor.organizationId, input.clientId, input.matterId);
    return this.prisma.$transaction(async (transaction) => {
      const before = await this.lockEvent(transaction, actor, id);
      if ((input.endsAt ?? before.endsAt) <= (input.startsAt ?? before.startsAt))
        throw new BadRequestException('O fim deve ser posterior ao início do compromisso');
      const rule =
        input.recurrenceRule === undefined ? before.recurrenceRule : input.recurrenceRule;
      assertRecurrenceEnd(
        rule,
        input.startsAt ?? before.startsAt,
        input.timezone ?? before.timezone,
      );
      if (
        before.recurrenceState &&
        ((input.startsAt && input.startsAt.getTime() !== before.startsAt.getTime()) ||
          (input.timezone && input.timezone !== before.timezone) ||
          rule !== before.recurrenceRule)
      ) {
        throw new ConflictException(
          'Edite as ocorrências futuras para preservar o histórico da série',
        );
      }
      const event = await transaction.calendarEvent.update({ where: { id }, data: input });
      await this.syncPendingHearingReminders(transaction, event);
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'UPDATE',
        resource: 'calendar_event',
        resourceId: id,
        before,
        after: event,
      });
      return calendarResponse(event);
    });
  }

  async controlSeries(actor: AuthenticatedActor, id: string, input: CalendarSeriesAction) {
    return this.prisma.$transaction(async (transaction) => {
      const before = await this.lockEvent(transaction, actor, id);
      if (!parseRecurrence(before.recurrenceRule) || before.status !== 'SCHEDULED')
        throw new ConflictException('O compromisso precisa ser uma série agendada');
      const state = readSeriesState(before.recurrenceState);
      const activePause = state.pauses.find(({ to }) => !to);
      if (input.action === 'PAUSE' ? activePause : !activePause) return calendarResponse(before);
      const now = new Date().toISOString();
      if (activePause) activePause.to = now;
      else state.pauses.push({ from: now });
      const event = await transaction.calendarEvent.update({
        where: { id },
        data: { recurrenceState: state },
      });
      await this.syncPendingHearingReminders(transaction, event);
      await this.recordRecurrenceChange(transaction, actor, before, event, input.action);
      return calendarResponse(event);
    });
  }

  async updateOccurrence(actor: AuthenticatedActor, id: string, input: CalendarOccurrenceInput) {
    return this.prisma.$transaction(async (transaction) => {
      const before = await this.lockEvent(transaction, actor, id);
      const original = new Date(input.originalStartsAt);
      const found = findOccurrence(before, original);
      if (!found || !before.recurrenceRule)
        throw new NotFoundException('Ocorrência não encontrada');
      if (before.status !== 'SCHEDULED')
        throw new ConflictException('Somente séries agendadas permitem editar ocorrências');
      const current = found.event;
      const state = readSeriesState(before.recurrenceState);
      const {
        startsAt = current.startsAt,
        endsAt = current.endsAt,
        recurrenceRule,
        ...changes
      } = input.changes;
      if (endsAt <= startsAt)
        throw new BadRequestException('O fim deve ser posterior ao início do compromisso');
      const key = original.toISOString();

      if (input.scope === 'OCCURRENCE') {
        state.overrides[key] = {
          title: current.title,
          type: current.type,
          status: current.status,
          description: current.description,
          location: current.location,
          allDay: current.allDay,
          reminderMinutes: current.reminderMinutes,
          ...changes,
          startsAt: startsAt.toISOString(),
          endsAt: endsAt.toISOString(),
        };
        const event = await transaction.calendarEvent.update({
          where: { id },
          data: { recurrenceState: state },
        });
        await this.syncPendingHearingReminders(transaction, event);
        await this.recordRecurrenceChange(transaction, actor, before, event, 'OCCURRENCE', key);
        return calendarResponse(event);
      }

      if (isSeriesPaused(state) && changes.status !== 'CANCELLED')
        throw new ConflictException('Retome a série antes de editar as ocorrências futuras');
      if (
        changes.status !== 'CANCELLED' &&
        Object.keys(state.overrides).some((date) => date >= key)
      )
        throw new ConflictException(
          'A série tem ocorrências alteradas nesse período. Edite-as individualmente ou cancele as futuras.',
        );

      const nextRule =
        recurrenceRule === undefined
          ? recurrenceForFuture(before.recurrenceRule, found.remaining)
          : recurrenceRule;
      if (changes.status !== 'CANCELLED') assertRecurrenceEnd(nextRule, startsAt, before.timezone);
      state.stopBefore = key;
      const event = await transaction.calendarEvent.update({
        where: { id },
        data: { recurrenceState: state },
      });
      await this.syncPendingHearingReminders(transaction, event);
      await this.recordRecurrenceChange(transaction, actor, before, event, 'FOLLOWING', key);
      if (changes.status === 'CANCELLED') return calendarResponse(event);

      const next = await transaction.calendarEvent.create({
        data: {
          organizationId: before.organizationId,
          clientId: before.clientId,
          matterId: before.matterId,
          createdById: before.createdById,
          title: current.title,
          description: current.description,
          location: current.location,
          type: current.type,
          allDay: current.allDay,
          reminderMinutes: current.reminderMinutes,
          ...changes,
          startsAt,
          endsAt,
          timezone: before.timezone,
          attendees: before.attendees ?? Prisma.JsonNull,
          recurrenceRule: nextRule,
        },
      });
      await this.scheduleCalendarReminders(transaction, next);
      await this.audit.record(transaction, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        actorSessionId: actor.sessionId,
        action: 'CREATE',
        resource: 'calendar_event',
        resourceId: next.id,
        after: next,
        metadata: { previousSeriesId: id, originalStartsAt: key },
      });
      return calendarResponse(next);
    });
  }

  private async lockEvent(
    transaction: Prisma.TransactionClient,
    actor: AuthenticatedActor,
    id: string,
  ) {
    const clientId = actor.clientId ?? null;
    await transaction.$queryRaw`
      SELECT id FROM calendar_events
      WHERE id = ${id}::uuid AND organization_id = ${actor.organizationId}::uuid
        AND (${clientId}::uuid IS NULL OR client_id = ${clientId}::uuid)
      FOR UPDATE`;
    const event = await transaction.calendarEvent.findFirst({
      where: {
        id,
        organizationId: actor.organizationId,
        ...(actor.clientId ? { clientId: actor.clientId } : {}),
      },
    });
    if (!event) throw new NotFoundException('Evento não encontrado');
    return event;
  }

  private assertCalendarClient(actor: AuthenticatedActor, clientId?: string) {
    if (actor.clientId && actor.clientId !== clientId)
      throw new ForbiddenException('Cliente fora do escopo da sessão');
  }

  private recordRecurrenceChange(
    transaction: Prisma.TransactionClient,
    actor: AuthenticatedActor,
    before: CalendarEvent,
    event: CalendarEvent,
    operation: string,
    originalStartsAt?: string,
  ) {
    return this.audit.record(transaction, {
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      actorSessionId: actor.sessionId,
      action: 'UPDATE',
      resource: 'calendar_event',
      resourceId: event.id,
      before,
      after: event,
      metadata: { operation, originalStartsAt },
    });
  }

  private async syncPendingHearingReminders(
    transaction: Prisma.TransactionClient,
    event: CalendarEvent,
  ) {
    await transaction.notification.deleteMany({
      where: {
        organizationId: event.organizationId,
        status: 'PENDING',
        AND: { metadata: { path: ['source'], equals: 'HEARING_REMINDER' } },
        metadata: { path: ['eventId'], equals: event.id },
      },
    });
    await this.scheduleCalendarReminders(transaction, event);
  }

  private async scheduleCalendarReminders(
    transaction: Prisma.TransactionClient,
    event: CalendarEvent,
  ) {
    if (parseRecurrence(event.recurrenceRule)) {
      const now = new Date();
      await queueRecurringHearingReminders(transaction, event, now, now);
    } else if (event.type === 'HEARING' && event.status === 'SCHEDULED') {
      await scheduleHearingReminders(transaction, {
        organizationId: event.organizationId,
        userId: event.createdById,
        eventId: event.id,
        eventTitle: event.title,
        startsAt: event.startsAt,
        reminderMinutes: event.reminderMinutes,
        ...(event.clientId ? { clientId: event.clientId } : {}),
      });
    }
  }

  private async assertTask(organizationId: string, taskId: string): Promise<void> {
    if (
      !(await this.prisma.task.findFirst({
        where: { id: taskId, organizationId, deletedAt: null },
      }))
    )
      throw new NotFoundException('Tarefa não encontrada');
  }

  private async assertLinks(
    organizationId: string,
    clientId?: string,
    matterId?: string,
    userId?: string,
  ): Promise<void> {
    const [clientCount, matter, userCount] = await Promise.all([
      clientId
        ? this.prisma.client.count({ where: { id: clientId, organizationId, deletedAt: null } })
        : 1,
      matterId
        ? this.prisma.matter.findFirst({
            where: { id: matterId, organizationId, deletedAt: null },
            select: { clientId: true },
          })
        : { clientId: clientId ?? null },
      userId
        ? this.prisma.user.count({
            where: { id: userId, organizationId, status: 'ACTIVE', deletedAt: null },
          })
        : 1,
    ]);
    if (clientCount !== 1 || !matter || userCount !== 1)
      throw new NotFoundException('Vínculo não encontrado');
    if (clientId && matterId && matter.clientId !== clientId)
      throw new NotFoundException('Processo não pertence ao cliente');
  }
}
