import { Injectable } from '@nestjs/common';
import { Prisma } from '@livio/db';
import { OrganizationScope } from '../auth/organization-scope';
import { PrismaService } from '../prisma/prisma.service';
import type { DashboardPeriod } from './dashboard.schemas';

export interface DashboardSummary {
  activeClients: number;
  activeMatters: number;
  overdueReceivables: number;
  openTasks: number;
  period: DashboardPeriod;
  bucket: 'month' | 'year';
  monthlyReceivables: Array<{
    month: string;
    currency: string;
    dueAmount: string;
    receivedAmount: string;
    outstandingAmount: string;
    installments: number;
  }>;
  generatedAt: string;
}

type SummaryRow = {
  active_clients: number;
  active_matters: number;
  overdue_receivables: number;
  open_tasks: number;
  month: Date;
  currency: string;
  due_amount: Prisma.Decimal;
  received_amount: Prisma.Decimal;
  outstanding_amount: Prisma.Decimal;
  installments: number;
};

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: OrganizationScope,
  ) {}

  async summary(period: DashboardPeriod = '6m'): Promise<DashboardSummary> {
    const tenant = this.scope.where();
    const allPeriod = period === 'all';
    const months = period === '3m' ? 3 : period === '12m' ? 12 : 6;
    const bucket = allPeriod ? 'year' : 'month';
    const dueDateFilter = allPeriod
      ? Prisma.empty
      : Prisma.sql`AND i.due_date >= date_trunc('month', CURRENT_DATE)
          AND i.due_date < date_trunc('month', CURRENT_DATE) + ${months} * INTERVAL '1 month'`;
    const organizationId = tenant.organizationId;
    const now = new Date();
    const rows = await this.prisma.$queryRaw<SummaryRow[]>(Prisma.sql`
          WITH counts AS (
            SELECT
              (SELECT COUNT(*)::int FROM public.clients
                WHERE organization_id = ${organizationId}::uuid AND deleted_at IS NULL) AS active_clients,
              (SELECT COUNT(*)::int FROM public.matters
                WHERE organization_id = ${organizationId}::uuid AND deleted_at IS NULL
                  AND status = 'ACTIVE') AS active_matters,
              (SELECT COUNT(*)::int FROM public.receivables
                WHERE organization_id = ${organizationId}::uuid
                  AND status IN ('OPEN', 'PARTIALLY_PAID', 'OVERDUE')
                  AND due_date < ${now}::date) AS overdue_receivables,
              (SELECT COUNT(*)::int FROM public.tasks
                WHERE organization_id = ${organizationId}::uuid AND deleted_at IS NULL
                  AND status IN ('OPEN', 'IN_PROGRESS', 'BLOCKED')) AS open_tasks
          ), installments_in_period AS (
            SELECT i.id, i.due_date, i.amount, r.currency
            FROM receivable_installments i
            JOIN receivables r ON r.id = i.receivable_id AND r.organization_id = i.organization_id
            WHERE i.organization_id = ${tenant.organizationId}::uuid
              AND i.status NOT IN ('CANCELLED', 'RENEGOTIATED')
              ${dueDateFilter}
          ), currencies AS (
            SELECT DISTINCT currency FROM installments_in_period
            UNION ALL
            SELECT 'BRL' WHERE NOT EXISTS (SELECT 1 FROM installments_in_period)
          ), bounds AS (
            SELECT
              CASE WHEN ${allPeriod}
                THEN COALESCE(date_trunc('year', MIN(due_date)), date_trunc('year', CURRENT_DATE))
                ELSE date_trunc('month', CURRENT_DATE)
              END AS first_bucket,
              CASE WHEN ${allPeriod}
                THEN GREATEST(
                  COALESCE(date_trunc('year', MAX(due_date)), date_trunc('year', CURRENT_DATE)),
                  date_trunc('year', CURRENT_DATE)
                )
                ELSE date_trunc('month', CURRENT_DATE) + ${months - 1} * INTERVAL '1 month'
              END AS last_bucket
            FROM installments_in_period
          ), buckets AS (
            SELECT generate_series(
              first_bucket,
              last_bucket,
              CASE WHEN ${allPeriod} THEN INTERVAL '1 year' ELSE INTERVAL '1 month' END
            )::date AS month
            FROM bounds
          ), paid AS (
            SELECT pa.installment_id, SUM(pa.amount) AS amount
            FROM payment_allocations pa
            JOIN payments p ON p.id = pa.payment_id AND p.status = 'CONFIRMED'
            JOIN installments_in_period ip ON ip.id = pa.installment_id
            WHERE pa.organization_id = ${tenant.organizationId}::uuid AND pa.reversed_at IS NULL
            GROUP BY pa.installment_id
          ), adjustments AS (
            SELECT fa.installment_id,
              SUM(CASE WHEN fa.kind IN ('DISCOUNT', 'REVERSAL') THEN -fa.amount ELSE fa.amount END) AS amount
            FROM financial_adjustments fa
            JOIN installments_in_period ip ON ip.id = fa.installment_id
            WHERE fa.organization_id = ${tenant.organizationId}::uuid AND fa.approved_at IS NOT NULL
            GROUP BY installment_id
          ), totals AS (
            SELECT CASE WHEN ${allPeriod}
                THEN date_trunc('year', i.due_date)::date
                ELSE date_trunc('month', i.due_date)::date
              END AS month, i.currency,
              SUM(i.amount + COALESCE(a.amount, 0)) AS due_amount,
              SUM(LEAST(COALESCE(p.amount, 0), i.amount + COALESCE(a.amount, 0))) AS received_amount,
              SUM(GREATEST(i.amount + COALESCE(a.amount, 0) - COALESCE(p.amount, 0), 0)) AS outstanding_amount,
              COUNT(*)::int AS installments
            FROM installments_in_period i
            LEFT JOIN paid p ON p.installment_id = i.id
            LEFT JOIN adjustments a ON a.installment_id = i.id
            GROUP BY 1, i.currency
          )
          SELECT counts.*, m.month, c.currency,
            COALESCE(t.due_amount, 0)::numeric(19,4) AS due_amount,
            COALESCE(t.received_amount, 0)::numeric(19,4) AS received_amount,
            COALESCE(t.outstanding_amount, 0)::numeric(19,4) AS outstanding_amount,
            COALESCE(t.installments, 0)::int AS installments
          FROM counts CROSS JOIN buckets m CROSS JOIN currencies c
          LEFT JOIN totals t ON t.month = m.month AND t.currency = c.currency
          ORDER BY m.month, c.currency`);
    const counts = rows[0];
    if (!counts) throw new Error('Resumo do painel sem período de referência');
    return {
      activeClients: counts.active_clients,
      activeMatters: counts.active_matters,
      overdueReceivables: counts.overdue_receivables,
      openTasks: counts.open_tasks,
      period,
      bucket,
      monthlyReceivables: rows.map((row) => ({
        month: row.month.toISOString().slice(0, 10),
        currency: row.currency,
        dueAmount: row.due_amount.toFixed(4),
        receivedAmount: row.received_amount.toFixed(4),
        outstandingAmount: row.outstanding_amount.toFixed(4),
        installments: row.installments,
      })),
      generatedAt: new Date().toISOString(),
    };
  }
}
