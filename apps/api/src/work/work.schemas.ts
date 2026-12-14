import { z } from 'zod';
import { parseRecurrence } from './calendar-recurrence';

export const internalNoteSchema = z
  .object({
    clientId: z.string().uuid().optional(),
    matterId: z.string().uuid().optional(),
    body: z.string().trim().min(1).max(20_000),
  })
  .refine((value) => value.clientId || value.matterId, { message: 'Informe cliente ou processo' });

export const clientMessageSchema = z.object({
  clientId: z.string().uuid(),
  matterId: z.string().uuid().optional(),
  body: z.string().trim().min(1).max(20_000),
});

const taskFields = z.object({
  clientId: z.string().uuid().optional(),
  matterId: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(240),
  description: z.string().max(10_000).optional(),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'BLOCKED', 'COMPLETED', 'CANCELLED']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
  assigneeId: z.string().uuid().optional(),
  dueAt: z.coerce.date().optional(),
});
export const createTaskSchema = taskFields.extend({
  status: taskFields.shape.status.default('OPEN'),
  priority: taskFields.shape.priority.default('MEDIUM'),
});
export const updateTaskSchema = taskFields.partial();
export const taskListQuerySchema = taskFields.pick({ status: true, priority: true }).partial();
export const taskCommentSchema = z.object({ body: z.string().trim().min(1).max(10_000) });
export const taskReminderSchema = z.object({ remindAt: z.coerce.date() });

const calendarEventFields = z.object({
  clientId: z.string().uuid().optional(),
  matterId: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(240),
  description: z.string().max(10_000).nullable().optional(),
  location: z.string().trim().max(500).nullable().optional(),
  type: z.enum(['HEARING', 'MEETING', 'LEGAL_DEADLINE', 'APPOINTMENT', 'OTHER']),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  timezone: z
    .string()
    .min(3)
    .max(80)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat('pt-BR', { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, 'Fuso horário inválido'),
  allDay: z.boolean(),
  attendees: z
    .array(z.object({ name: z.string().min(1).max(200), email: z.string().email().optional() }))
    .max(100),
  recurrenceRule: z
    .string()
    .refine((rule) => parseRecurrence(rule) !== undefined, 'Regra de repetição inválida')
    .nullable()
    .optional(),
  reminderMinutes: z
    .array(z.number().int().min(1).max(10_080))
    .max(8)
    .refine((values) => new Set(values).size === values.length, {
      message: 'Não repita o mesmo intervalo de aviso',
    })
    .optional(),
});

export const calendarEventSchema = calendarEventFields
  .extend({
    timezone: calendarEventFields.shape.timezone.default('America/Sao_Paulo'),
    allDay: calendarEventFields.shape.allDay.default(false),
    attendees: calendarEventFields.shape.attendees.default([]),
  })
  .refine((value) => value.endsAt > value.startsAt, {
    message: 'Fim deve ser posterior ao início',
    path: ['endsAt'],
  });

export const updateCalendarEventSchema = calendarEventFields
  .partial()
  .extend({ status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']).optional() })
  .refine((value) => !value.startsAt || !value.endsAt || value.endsAt > value.startsAt, {
    message: 'Fim deve ser posterior ao início',
    path: ['endsAt'],
  });

export const calendarWindowSchema = z
  .object({ from: z.iso.datetime().optional(), to: z.iso.datetime().optional() })
  .refine(({ from, to }) => {
    if (!from || !to) return from === to;
    const milliseconds = Date.parse(to) - Date.parse(from);
    return milliseconds > 0 && milliseconds <= 366 * 86_400_000;
  }, 'Informe início e fim de um período de até 366 dias');

export const calendarSeriesActionSchema = z.object({ action: z.enum(['PAUSE', 'RESUME']) });

export const calendarOccurrenceSchema = z
  .object({
    originalStartsAt: z.iso.datetime(),
    scope: z.enum(['OCCURRENCE', 'FOLLOWING']),
    changes: calendarEventFields
      .omit({ clientId: true, matterId: true, timezone: true, attendees: true })
      .partial()
      .extend({ status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']).optional() })
      .strict()
      .refine((changes) => Object.keys(changes).length > 0, 'Informe os dados a alterar'),
  })
  .refine(
    ({ scope, changes }) => scope === 'FOLLOWING' || changes.recurrenceRule === undefined,
    'A frequência pertence à série',
  );

export type InternalNoteInput = z.infer<typeof internalNoteSchema>;
export type ClientMessageInput = z.infer<typeof clientMessageSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type TaskListQuery = z.infer<typeof taskListQuerySchema>;
export type TaskCommentInput = z.infer<typeof taskCommentSchema>;
export type TaskReminderInput = z.infer<typeof taskReminderSchema>;
export type CalendarEventInput = z.infer<typeof calendarEventSchema>;
export type UpdateCalendarEventInput = z.infer<typeof updateCalendarEventSchema>;
export type CalendarWindow = z.infer<typeof calendarWindowSchema>;
export type CalendarSeriesAction = z.infer<typeof calendarSeriesActionSchema>;
export type CalendarOccurrenceInput = z.infer<typeof calendarOccurrenceSchema>;
