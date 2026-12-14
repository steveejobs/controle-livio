import type { CalendarEvent } from '@livio/db';
import { z } from 'zod';

const day = 86_400_000;
const rulePattern =
  /^FREQ=(DAILY|WEEKLY|MONTHLY)(?:;INTERVAL=(\d{1,2}))?(?:;(?:COUNT=(\d{1,3})|UNTIL=(\d{8})))?$/;

export function parseRecurrence(rule: string | null | undefined) {
  const match = rule?.match(rulePattern);
  if (!match) return undefined;
  const interval = Number(match[2] ?? '1');
  const count = match[3] === undefined ? undefined : Number(match[3]);
  const rawUntil = match[4];
  const until = rawUntil
    ? `${rawUntil.slice(0, 4)}-${rawUntil.slice(4, 6)}-${rawUntil.slice(6)}`
    : undefined;
  if (!interval || count === 0 || (until && !z.iso.date().safeParse(until).success))
    return undefined;
  return { frequency: match[1] as 'DAILY' | 'WEEKLY' | 'MONTHLY', interval, count, until };
}

const overrideSchema = z.object({
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  title: z.string(),
  description: z.string().nullable(),
  location: z.string().nullable(),
  type: z.enum(['HEARING', 'MEETING', 'LEGAL_DEADLINE', 'APPOINTMENT', 'OTHER']),
  status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']),
  allDay: z.boolean(),
  reminderMinutes: z.array(z.number().int().min(1).max(10_080)).max(8),
});

const seriesStateSchema = z.object({
  pauses: z
    .array(z.object({ from: z.iso.datetime(), to: z.iso.datetime().optional() }))
    .default([]),
  overrides: z.record(z.iso.datetime(), overrideSchema).default({}),
  stopBefore: z.iso.datetime().optional(),
});
export type SeriesState = z.infer<typeof seriesStateSchema>;

export function readSeriesState(value: unknown): SeriesState {
  return seriesStateSchema.parse(value ?? {});
}

type SeriesEvent = Pick<
  CalendarEvent,
  | 'id'
  | 'startsAt'
  | 'endsAt'
  | 'timezone'
  | 'title'
  | 'description'
  | 'location'
  | 'type'
  | 'status'
  | 'allDay'
  | 'reminderMinutes'
  | 'recurrenceRule'
> & { recurrenceState?: unknown };

export function isSeriesPaused(state: SeriesState): boolean {
  return state.pauses.some(({ to }) => !to);
}

function zonedCalendar(timeZone: string) {
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  function civil(instant: Date) {
    const parts = Object.fromEntries(
      format.formatToParts(instant).map(({ type, value }) => [type, value]),
    );
    return new Date(
      `${parts.year!.padStart(4, '0')}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}.${String(instant.getUTCMilliseconds()).padStart(3, '0')}Z`,
    );
  }
  function instant(wall: Date) {
    const target = wall.getTime();
    const offsets = [-day, day].map((distance) => {
      const guess = new Date(target + distance);
      return civil(guess).getTime() - guess.getTime();
    });
    const matching = offsets
      .map((offset) => new Date(target - offset))
      .filter((guess) => civil(guess).getTime() === target)
      .sort((first, second) => first.getTime() - second.getTime());
    return matching[0];
  }
  return { civil, instant };
}

export function seriesDate(instant: Date, timeZone: string): string {
  return zonedCalendar(timeZone).civil(instant).toISOString().slice(0, 10);
}

function differenceInMonths(from: Date, to: Date): number {
  return (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
}

function moveMonth(anchor: Date, months: number) {
  const date = new Date(anchor);
  const dayOfMonth = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const destinationMonth = date.getUTCMonth();
  date.setUTCDate(dayOfMonth);
  return date.getUTCMonth() === destinationMonth ? date : undefined;
}

type Recurrence = NonNullable<ReturnType<typeof parseRecurrence>>;

function* recurrenceStarts(
  event: SeriesEvent,
  rule: Recurrence,
  from: Date,
  to: Date,
  state: SeriesState,
) {
  const calendar = zonedCalendar(event.timezone);
  const anchor = calendar.civil(event.startsAt);
  const lowerBound = calendar.civil(from);
  const upperBound = calendar.civil(to);
  const monthly = rule.frequency === 'MONTHLY';
  const step = rule.interval * (rule.frequency === 'WEEKLY' ? 7 : 1);
  const distance = (date: Date) =>
    monthly ? differenceInMonths(anchor, date) : (date.getTime() - anchor.getTime()) / day;
  const last = Math.ceil(distance(upperBound) / step) + 1;
  const first =
    rule.count === undefined ? Math.max(0, Math.floor(distance(lowerBound) / step) - 1) : 0;
  let ordinal = rule.count === undefined ? undefined : 0;
  for (let position = first; position <= last; position += 1) {
    const wall = monthly
      ? moveMonth(anchor, position * step)
      : new Date(anchor.getTime() + position * step * day);
    if (!wall) continue;
    if (rule.until && wall.toISOString().slice(0, 10) > rule.until) break;
    const original = position === 0 ? event.startsAt : calendar.instant(wall);
    if (!original) continue;
    if (state.stopBefore && original >= new Date(state.stopBefore)) break;
    if (ordinal !== undefined) {
      if (ordinal >= rule.count!) break;
      ordinal += 1;
    }
    if (original >= to) break;
    if (original >= from)
      yield { original, remaining: ordinal === undefined ? undefined : rule.count! - ordinal + 1 };
  }
}

function occurrence<T extends SeriesEvent>(event: T, state: SeriesState, original: Date) {
  const key = original.toISOString();
  const override = state.overrides[key];
  const startsAt = override ? new Date(override.startsAt) : original;
  const duration = event.endsAt.getTime() - event.startsAt.getTime();
  const endsAt = override ? new Date(override.endsAt) : new Date(startsAt.getTime() + duration);
  const paused = state.pauses.some(
    ({ from, to }) =>
      (key >= from && (!to || key < to)) ||
      (startsAt.toISOString() >= from && (!to || startsAt.toISOString() < to)),
  );
  return {
    ...event,
    ...override,
    status: event.status === 'SCHEDULED' ? (override?.status ?? event.status) : event.status,
    startsAt,
    endsAt,
    recurrence: {
      seriesId: event.id,
      originalStartsAt: key,
      paused,
      seriesPaused: isSeriesPaused(state),
      seriesStatus: event.status,
    },
  };
}

export type CalendarOccurrence<T extends SeriesEvent> = ReturnType<typeof occurrence<T>>;

export function projectOccurrences<T extends SeriesEvent>(event: T, from: Date, to: Date) {
  const rule = parseRecurrence(event.recurrenceRule);
  if (!rule) return [];
  const parsed = seriesStateSchema.safeParse(event.recurrenceState ?? {});
  if (!parsed.success) return [];
  try {
    new Intl.DateTimeFormat('en', { timeZone: event.timezone });
  } catch {
    return [];
  }
  const state = parsed.data;
  const duration = event.endsAt.getTime() - event.startsAt.getTime();
  const found = new Map<string, CalendarOccurrence<T>>();
  function add(original: Date) {
    const item = occurrence(event, state, original);
    if (item.startsAt < to && item.endsAt > from) found.set(original.toISOString(), item);
  }
  for (const { original } of recurrenceStarts(
    event,
    rule,
    new Date(from.getTime() - duration),
    to,
    state,
  ))
    add(original);
  // An edited occurrence can overlap the selected window even when its original date does not.
  for (const key of Object.keys(state.overrides))
    if (!state.stopBefore || key < state.stopBefore) add(new Date(key));
  return [...found.values()].sort(
    (first, second) => first.startsAt.getTime() - second.startsAt.getTime(),
  );
}

export function findOccurrence<T extends SeriesEvent>(event: T, original: Date) {
  const rule = parseRecurrence(event.recurrenceRule);
  if (!rule) return undefined;
  const state = readSeriesState(event.recurrenceState);
  const [found] = recurrenceStarts(event, rule, original, new Date(original.getTime() + 1), state);
  if (!found) return undefined;
  return { event: occurrence(event, state, original), remaining: found.remaining };
}

export function recurrenceForFuture(rule: string, remaining: number | undefined): string {
  return remaining === undefined ? rule : rule.replace(/;COUNT=\d+$/, `;COUNT=${remaining}`);
}
