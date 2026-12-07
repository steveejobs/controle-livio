import type { CalendarEvent } from '@livio/db';
import type { AuthenticatedActor } from '@livio/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queueRecurringHearingReminders } from '../notifications/recurring-hearing-reminders';
import {
  findOccurrence,
  parseRecurrence,
  projectOccurrences,
  readSeriesState,
} from './calendar-recurrence';
import {
  calendarEventSchema,
  calendarOccurrenceSchema,
  calendarWindowSchema,
} from './work.schemas';
import { WorkService } from './work.service';

const date = (value: string) => new Date(value);
const actor: AuthenticatedActor = {
  userId: 'user-a',
  organizationId: 'org-a',
  permissions: ['calendar:update'],
};

const series: CalendarEvent = {
  id: 'event-a',
  organizationId: actor.organizationId,
  createdById: actor.userId,
  clientId: 'client-a',
  matterId: null,
  title: 'Audiência fictícia',
  description: null,
  location: null,
  type: 'HEARING',
  status: 'SCHEDULED',
  startsAt: date('2030-01-30T14:00:00Z'),
  endsAt: date('2030-01-30T15:00:00Z'),
  timezone: 'America/Sao_Paulo',
  allDay: false,
  attendees: [],
  recurrenceRule: 'FREQ=DAILY;COUNT=5',
  recurrenceState: null,
  reminderMinutes: [60, 10],
  createdAt: date('2030-01-29T08:00:00Z'),
  updatedAt: date('2030-01-29T08:00:00Z'),
};

function starts(event: CalendarEvent, from: string, to: string) {
  return projectOccurrences(event, date(from), date(to)).map(({ startsAt }) =>
    startsAt.toISOString(),
  );
}

describe('Projeção da série', () => {
  it('mantém datas explícitas e rejeita frequência, intervalos ou datas finais inválidos', () => {
    expect(parseRecurrence('FREQ=DAILY;INTERVAL=2;COUNT=4')).toEqual({
      frequency: 'DAILY',
      interval: 2,
      count: 4,
      until: undefined,
    });
    expect(parseRecurrence('FREQ=WEEKLY;UNTIL=20300203')?.until).toBe('2030-02-03');
    for (const rule of [
      'FREQ=YEARLY',
      'FREQ=DAILY;INTERVAL=0',
      'FREQ=DAILY;COUNT=0',
      'FREQ=WEEKLY;UNTIL=20300229',
    ]) {
      expect(calendarEventSchema.safeParse({ ...series, recurrenceRule: rule }).success).toBe(
        false,
      );
    }
    expect(calendarWindowSchema.safeParse({ from: '2030-02-01T00:00:00Z' }).success).toBe(false);
    expect(
      calendarWindowSchema.safeParse({ from: '2030-02-01T00:00:00Z', to: '2032-02-01T00:00:00Z' })
        .success,
    ).toBe(false);
  });

  it('inclui a data final no fuso da série e pula datas vencidas na janela consultada', () => {
    const event = {
      ...series,
      startsAt: date('2030-01-31T02:00:00Z'),
      endsAt: date('2030-01-31T03:00:00Z'),
      recurrenceRule: 'FREQ=DAILY;INTERVAL=2;UNTIL=20300203',
    };
    expect(starts(event, '2030-02-01', '2030-02-08')).toEqual([
      '2030-02-02T02:00:00.000Z',
      '2030-02-04T02:00:00.000Z',
    ]);
  });

  it('preserva a hora local semanal na troca de horário de verão', () => {
    const event = {
      ...series,
      timezone: 'America/New_York',
      startsAt: date('2030-03-03T14:00:00Z'),
      endsAt: date('2030-03-03T15:00:00Z'),
      recurrenceRule: 'FREQ=WEEKLY;COUNT=3',
    };
    expect(starts(event, '2030-03-01', '2030-04-01')).toEqual([
      '2030-03-03T14:00:00.000Z',
      '2030-03-10T13:00:00.000Z',
      '2030-03-17T13:00:00.000Z',
    ]);
  });

  it('não conta horários locais inexistentes e usa a primeira hora repetida', () => {
    const noonSpring = {
      ...series,
      timezone: 'America/New_York',
      startsAt: date('2030-03-09T07:30:00Z'),
      endsAt: date('2030-03-09T08:30:00Z'),
      recurrenceRule: 'FREQ=DAILY;COUNT=3',
    };
    expect(starts(noonSpring, '2030-03-09', '2030-03-14')).toEqual([
      '2030-03-09T07:30:00.000Z',
      '2030-03-11T06:30:00.000Z',
      '2030-03-12T06:30:00.000Z',
    ]);
    const fall = {
      ...noonSpring,
      startsAt: date('2030-11-02T05:30:00Z'),
      endsAt: date('2030-11-02T06:30:00Z'),
    };
    expect(starts(fall, '2030-11-02', '2030-11-06')[1]).toBe('2030-11-03T05:30:00.000Z');
  });

  it('não inventa datas mensais ausentes e conta 29 de fevereiro apenas em ano bissexto', () => {
    const event = {
      ...series,
      startsAt: date('2028-01-31T14:00:00Z'),
      endsAt: date('2028-01-31T15:00:00Z'),
      recurrenceRule: 'FREQ=MONTHLY;COUNT=3',
    };
    expect(starts(event, '2028-01-01', '2028-06-01')).toEqual([
      '2028-01-31T14:00:00.000Z',
      '2028-03-31T14:00:00.000Z',
      '2028-05-31T14:00:00.000Z',
    ]);
    const leap = {
      ...event,
      startsAt: date('2028-02-29T14:00:00Z'),
      endsAt: date('2028-02-29T15:00:00Z'),
      recurrenceRule: 'FREQ=MONTHLY;INTERVAL=12;COUNT=2',
    };
    expect(starts(leap, '2028-02-01', '2033-03-01')).toEqual([
      '2028-02-29T14:00:00.000Z',
      '2032-02-29T14:00:00.000Z',
    ]);
  });

  it('localiza uma ocorrência apenas pela data original e recusa edição de frequência individual', () => {
    expect(findOccurrence(series, date('2030-01-31T14:00:00Z'))?.remaining).toBe(4);
    expect(findOccurrence(series, date('2030-01-31T15:00:00Z'))).toBeUndefined();
    expect(
      calendarOccurrenceSchema.safeParse({
        originalStartsAt: '2030-01-31T14:00:00Z',
        scope: 'OCCURRENCE',
        changes: { recurrenceRule: 'FREQ=DAILY' },
      }).success,
    ).toBe(false);
  });
});

function transactionFixture() {
  let current = { ...series };
  const audit = { record: vi.fn() };
  const transaction = {
    $queryRaw: vi.fn().mockResolvedValue([{ id: current.id }]),
    calendarEvent: {
      findFirst: vi.fn(async () => structuredClone(current)),
      update: vi.fn(async ({ data }) => {
        current = { ...current, ...data };
        return current;
      }),
      create: vi.fn(async ({ data }) => ({ ...series, ...data, id: 'event-new' })),
    },
    notification: {
      deleteMany: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
      createMany: vi.fn(),
      create: vi.fn(),
    },
  };
  const prisma = {
    $transaction: async (operation: (tx: typeof transaction) => unknown) => operation(transaction),
  };
  return {
    transaction,
    audit,
    service: new WorkService(prisma as never, audit as never),
    current: () => current,
  };
}

describe('Operações e avisos da série', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(date('2030-01-30T08:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('pausa e retoma idempotentemente, preserva o intervalo anterior e não fila avisos vencidos', async () => {
    const { service, current, audit, transaction } = transactionFixture();
    await service.controlSeries(actor, series.id, { action: 'PAUSE' });
    await service.controlSeries(actor, series.id, { action: 'PAUSE' });
    expect(transaction.notification.createMany).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledTimes(1);
    vi.setSystemTime(date('2030-01-31T08:00:00Z'));
    await service.controlSeries(actor, series.id, { action: 'RESUME' });
    await service.controlSeries(actor, series.id, { action: 'RESUME' });
    const pauses = readSeriesState(current().recurrenceState).pauses;
    expect(pauses).toEqual([{ from: '2030-01-30T08:00:00.000Z', to: '2030-01-31T08:00:00.000Z' }]);
    expect(audit.record).toHaveBeenCalledTimes(2);
    expect(transaction.notification.createMany).toHaveBeenCalledTimes(1);
    const projected = projectOccurrences(current(), date('2030-01-30'), date('2030-02-01'));
    expect(projected.map(({ recurrence }) => recurrence.paused)).toEqual([true, false]);
  });

  it('altera uma única ocorrência, mesmo deslocada para fora da janela de origem, e mantém a identidade', async () => {
    const { service, current } = transactionFixture();
    await service.updateOccurrence(actor, series.id, {
      originalStartsAt: '2030-01-31T14:00:00.000Z',
      scope: 'OCCURRENCE',
      changes: {
        startsAt: date('2030-02-14T14:00:00Z'),
        endsAt: date('2030-02-14T15:00:00Z'),
        title: 'Adiada',
      },
    });
    expect(starts(current(), '2030-01-31', '2030-02-01')).toEqual([]);
    expect(projectOccurrences(current(), date('2030-02-14'), date('2030-02-15'))).toMatchObject([
      { title: 'Adiada', recurrence: { originalStartsAt: '2030-01-31T14:00:00.000Z' } },
    ]);
  });

  it('edita as ocorrências futuras com a contagem restante e autentica o escopo para ambas as séries', async () => {
    const { service, current, transaction, audit } = transactionFixture();
    await service.updateOccurrence(actor, series.id, {
      originalStartsAt: '2030-02-01T14:00:00.000Z',
      scope: 'FOLLOWING',
      changes: { title: 'Novo título' },
    });
    expect(starts(current(), '2030-01-30', '2030-02-05')).toHaveLength(2);
    expect(transaction.calendarEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: actor.organizationId,
          clientId: series.clientId,
          title: 'Novo título',
          recurrenceRule: 'FREQ=DAILY;COUNT=3',
        }),
      }),
    );
    expect(audit.record).toHaveBeenCalledTimes(2);
    expect(transaction.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('cancela a ocorrência escolhida ou as seguintes sem reaproveitar avisos pendentes', async () => {
    const { service, current, transaction } = transactionFixture();
    await service.updateOccurrence(actor, series.id, {
      originalStartsAt: '2030-01-31T14:00:00.000Z',
      scope: 'OCCURRENCE',
      changes: { status: 'CANCELLED' },
    });
    expect(findOccurrence(current(), date('2030-01-31T14:00:00.000Z'))?.event.status).toBe(
      'CANCELLED',
    );
    await service.updateOccurrence(actor, series.id, {
      originalStartsAt: '2030-02-01T14:00:00.000Z',
      scope: 'FOLLOWING',
      changes: { status: 'CANCELLED' },
    });
    expect(findOccurrence(current(), date('2030-02-01T14:00:00.000Z'))).toBeUndefined();
    expect(transaction.calendarEvent.create).not.toHaveBeenCalled();
    expect(transaction.notification.deleteMany).toHaveBeenCalledTimes(2);
  });

  it('busca o registro bloqueado com organização e cliente do ator', async () => {
    const { service, transaction, audit } = transactionFixture();
    transaction.calendarEvent.findFirst.mockResolvedValueOnce(null as never);
    await expect(
      service.controlSeries({ ...actor, clientId: 'client-b' }, series.id, { action: 'PAUSE' }),
    ).rejects.toThrow('Evento não encontrado');
    expect(transaction.calendarEvent.findFirst).toHaveBeenCalledWith({
      where: { id: series.id, organizationId: actor.organizationId, clientId: 'client-b' },
    });
    expect(transaction.calendarEvent.update).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('cancela as próximas ocorrências de uma série pausada sem reativar seus avisos', async () => {
    const { service, current, transaction } = transactionFixture();
    await service.controlSeries(actor, series.id, { action: 'PAUSE' });
    await service.updateOccurrence(actor, series.id, {
      originalStartsAt: '2030-01-31T14:00:00.000Z',
      scope: 'FOLLOWING',
      changes: { status: 'CANCELLED' },
    });
    expect(starts(current(), '2030-01-30', '2030-02-05')).toEqual(['2030-01-30T14:00:00.000Z']);
    expect(transaction.calendarEvent.create).not.toHaveBeenCalled();
    expect(transaction.notification.createMany).not.toHaveBeenCalled();
  });

  it('usa IDs determinísticos em retry e preserva aviso legado da primeira ocorrência', async () => {
    const { transaction } = transactionFixture();
    const now = date('2030-01-30T08:00:00Z');
    transaction.notification.findMany.mockResolvedValue([
      {
        scheduledAt: date('2030-01-30T13:00:00Z'),
        metadata: { startsAt: '2030-01-30T14:00:00.000Z', minutesBefore: 60 },
      },
    ]);
    await queueRecurringHearingReminders(transaction as never, series, now, now);
    await queueRecurringHearingReminders(transaction as never, series, now, now);
    const [first, retry] = transaction.notification.createMany.mock.calls;
    expect(first).toEqual(retry);
    expect(first?.[0].data).toHaveLength(9);
    expect(first?.[0].skipDuplicates).toBe(true);
  });
});
