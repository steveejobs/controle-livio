import { Prisma } from '@livio/db';
import type { AuthenticatedActor } from '@livio/shared';
import { describe, expect, it, vi } from 'vitest';
import { ReportsService } from './reports.service';

const actor: AuthenticatedActor = {
  userId: 'user-a',
  organizationId: 'org-a',
  permissions: ['reports:view'],
};

describe('ReportsService contratos vigentes', () => {
  it('restringe situação e vigência no escritório, preservando valores e moedas por contrato', async () => {
    const findMany = vi.fn().mockResolvedValue([
      { currency: 'USD', fixedAmount: new Prisma.Decimal('103.1925') },
      { currency: 'BRL', fixedAmount: new Prisma.Decimal('75.00') },
    ]);
    const service = new ReportsService({ contract: { findMany } } as never);
    const result = await service.activeContracts(actor);
    const where = findMany.mock.calls[0]?.[0].where;
    expect(where).toMatchObject({
      organizationId: 'org-a',
      status: 'ACTIVE',
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: expect.any(Date) } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: expect.any(Date) } }] },
      ],
    });
    expect(where.AND[0].OR[1].startsAt.lte).toEqual(where.AND[1].OR[1].endsAt.gte);
    expect(result.rows).toEqual([
      { currency: 'USD', fixedAmount: '103.1925' },
      { currency: 'BRL', fixedAmount: '75.00' },
    ]);
  });
});

describe('ReportsService fluxo de caixa', () => {
  it('separa recebimentos confirmados, despesas pagas e previsões sem arredondar Decimal', async () => {
    const queryRaw = vi.fn().mockResolvedValue([
      {
        period: new Date('2026-10-01T00:00:00.000Z'),
        currency: 'BRL',
        received_amount: new Prisma.Decimal('100.1234'),
        paid_expenses: new Prisma.Decimal('22.1111'),
        net_cash: new Prisma.Decimal('78.0123'),
        expected_receivables: new Prisma.Decimal('50.0001'),
        expected_expenses: new Prisma.Decimal('10.0001'),
        projected_net: new Prisma.Decimal('40.0000'),
        pending_approval_expenses: new Prisma.Decimal('5.5000'),
        open_installments: 2,
        confirmed_payments: 1,
        approved_expenses: 1,
        paid_expense_count: 1,
      },
      {
        period: new Date('2026-10-01T00:00:00.000Z'),
        currency: 'USD',
        received_amount: new Prisma.Decimal('12.0001'),
        paid_expenses: new Prisma.Decimal('4.0000'),
        net_cash: new Prisma.Decimal('8.0001'),
        expected_receivables: new Prisma.Decimal('0.0000'),
        expected_expenses: new Prisma.Decimal('0.0000'),
        projected_net: new Prisma.Decimal('0.0000'),
        pending_approval_expenses: new Prisma.Decimal('0.0000'),
        open_installments: 0,
        confirmed_payments: 1,
        approved_expenses: 0,
        paid_expense_count: 1,
      },
    ]);
    const service = new ReportsService({ $queryRaw: queryRaw } as never);

    const result = await service.cashFlow(actor, {
      from: new Date('2026-10-01T00:00:00.000Z'),
      to: new Date('2026-11-01T00:00:00.000Z'),
      groupBy: 'month',
    });

    expect(result.basis).toBe('caixa_real_e_previsão_por_vencimento');
    expect(result.rows[0]).toMatchObject({
      currency: 'BRL',
      received_amount: '100.1234',
      paid_expenses: '22.1111',
      net_cash: '78.0123',
      expected_receivables: '50.0001',
      expected_expenses: '10.0001',
      projected_net: '40.0000',
      pending_approval_expenses: '5.5000',
    });
    expect(result.rows[1]).toMatchObject({ currency: 'USD', received_amount: '12.0001' });
    expect(queryRaw.mock.calls[0]?.[0].sql).toContain('GROUP BY 1, 2');
    expect(queryRaw).toHaveBeenCalledOnce();
  });

  it('separa recebimentos confirmados por moeda e preserva a precisão do ledger', async () => {
    const queryRaw = vi.fn().mockResolvedValue([
      {
        period: new Date('2026-10-01T00:00:00.000Z'),
        currency: 'BRL',
        amount: new Prisma.Decimal('45.6789'),
        payments: 1,
      },
      {
        period: new Date('2026-10-01T00:00:00.000Z'),
        currency: 'USD',
        amount: new Prisma.Decimal('17.0001'),
        payments: 1,
      },
    ]);
    const service = new ReportsService({ $queryRaw: queryRaw } as never);

    await expect(
      service.received(actor, {
        from: new Date('2026-10-01T00:00:00.000Z'),
        to: new Date('2026-11-01T00:00:00.000Z'),
        groupBy: 'month',
      }),
    ).resolves.toMatchObject({
      basis: 'recebimento/caixa',
      rows: [
        { currency: 'BRL', amount: '45.6789' },
        { currency: 'USD', amount: '17.0001' },
      ],
    });
    const query = queryRaw.mock.calls[0]?.[0];
    expect(query?.sql).toContain("status = 'CONFIRMED'");
    expect(query?.sql).toMatch(/GROUP BY\s+\w+,\s*currency/i);
  });

  it('calcula caixa real por cliente/processo apenas com alocações e despesas pagas do tenant', async () => {
    const queryRaw = vi.fn().mockResolvedValue([
      {
        client_id: 'client-a',
        client: 'Cliente QA sintético',
        currency: 'BRL',
        matter_id: 'matter-a',
        matter: 'QA-001',
        received_amount: new Prisma.Decimal('75.5555'),
        paid_expenses: new Prisma.Decimal('12.1111'),
        net_cash: new Prisma.Decimal('63.4444'),
      },
    ]);
    const service = new ReportsService({ $queryRaw: queryRaw } as never);

    const result = await service.cashFlowByClient(actor, {
      from: new Date('2026-10-01T00:00:00.000Z'),
      to: new Date('2026-11-01T00:00:00.000Z'),
      groupBy: 'month',
    });

    expect(result.rows[0]).toMatchObject({
      currency: 'BRL',
      received_amount: '75.5555',
      paid_expenses: '12.1111',
      net_cash: '63.4444',
    });
    const query = queryRaw.mock.calls[0]?.[0];
    expect(query?.sql).toContain('pa.reversed_at IS NULL');
    expect(query?.sql).toContain("p.status = 'CONFIRMED'");
    expect(query?.sql).toContain("status = 'PAID'");
  });

  it('inclui moeda nas linhas e nas chaves de agrupamento dos demais relatórios monetários', async () => {
    const queryRaw = vi.fn().mockResolvedValue([]);
    const service = new ReportsService({ $queryRaw: queryRaw } as never);
    const range = {
      from: new Date('2026-10-01'),
      to: new Date('2026-11-01'),
      groupBy: 'month',
    } as const;

    for (const report of [
      'receivables-due',
      'accrual',
      'aging',
      'delinquent-clients',
      'revenue-by-lawyer',
      'revenue-by-service',
    ] as const) {
      await service.run(actor, report, range);
      expect(queryRaw.mock.lastCall?.[0].sql, report).toMatch(/GROUP BY[^\n]+\bcurrency\b/i);
    }
    for (const report of ['overdue', 'partial-payments', 'reconciliation'] as const) {
      await service.run(actor, report);
      expect(queryRaw.mock.lastCall?.[0].sql, report).toMatch(/SELECT[^\n]*\bcurrency\b/i);
    }
  });
});
