import { z } from 'zod';

export const reportRangeSchema = z
  .object({
    from: z.coerce.date(),
    to: z.coerce.date(),
    groupBy: z.enum(['day', 'week', 'month']).default('day'),
  })
  .refine((value) => value.to >= value.from, { message: 'Período inválido', path: ['to'] });

export const reportNameSchema = z.enum([
  'receivables-due',
  'received',
  'accrual',
  'overdue',
  'aging',
  'cash-forecast',
  'cash-flow',
  'cash-flow-by-client',
  'partial-payments',
  'active-contracts',
  'revenue-by-lawyer',
  'revenue-by-service',
  'delinquent-clients',
  'reconciliation',
]);

export const reportPageQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  groupBy: z.enum(['day', 'week', 'month']).default('day'),
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export type ReportPageQuery = z.infer<typeof reportPageQuerySchema>;
export type ReportRange = z.infer<typeof reportRangeSchema>;
export type ReportName = z.infer<typeof reportNameSchema>;
