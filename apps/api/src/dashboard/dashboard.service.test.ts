import { Prisma } from '@livio/db';
import { describe, expect, it, vi } from 'vitest';
import { DashboardService } from './dashboard.service';

describe('resumo do dashboard', () => {
  it('separa moedas do mesmo mês e mantém quatro casas decimais', async () => {
    const rows = [
      {
        active_clients: 2,
        active_matters: 4,
        overdue_receivables: 1,
        open_tasks: 5,
        month: new Date('2026-08-01T00:00:00.000Z'),
        currency: 'BRL',
        due_amount: new Prisma.Decimal('1000.25'),
        received_amount: new Prisma.Decimal('400.10'),
        outstanding_amount: new Prisma.Decimal('600.15'),
        installments: 3,
      },
      {
        active_clients: 2,
        active_matters: 4,
        overdue_receivables: 1,
        open_tasks: 5,
        month: new Date('2026-08-01T00:00:00.000Z'),
        currency: 'USD',
        due_amount: new Prisma.Decimal('11.2345'),
        received_amount: new Prisma.Decimal('1.1234'),
        outstanding_amount: new Prisma.Decimal('10.1111'),
        installments: 1,
      },
    ];
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValue(rows),
    };
    const scope = { where: vi.fn(() => ({ organizationId: 'organization-a' })) };
    const service = new DashboardService(prisma as never, scope as never);

    const result = await service.summary();
    expect(prisma.$queryRaw).toHaveBeenCalledOnce();
    const query = prisma.$queryRaw.mock.calls[0]?.[0] as Prisma.Sql;
    expect(query.sql).toContain('GROUP BY 1, i.currency');
    expect(query.sql).toContain('t.currency = c.currency');

    expect(result).toEqual(
      expect.objectContaining({
        activeClients: 2,
        activeMatters: 4,
        overdueReceivables: 1,
        openTasks: 5,
        monthlyReceivables: [
          {
            month: '2026-08-01',
            currency: 'BRL',
            dueAmount: '1000.2500',
            receivedAmount: '400.1000',
            outstandingAmount: '600.1500',
            installments: 3,
          },
          {
            month: '2026-08-01',
            currency: 'USD',
            dueAmount: '11.2345',
            receivedAmount: '1.1234',
            outstandingAmount: '10.1111',
            installments: 1,
          },
        ],
      }),
    );
  });

  it('agrupa todo o período por ano e inclui histórico e projeções', async () => {
    const rows = [
      {
        active_clients: 0,
        active_matters: 0,
        overdue_receivables: 0,
        open_tasks: 0,
        month: new Date('2020-01-01T00:00:00.000Z'),
        currency: 'BRL',
        due_amount: new Prisma.Decimal('2500.00'),
        received_amount: new Prisma.Decimal('2000.00'),
        outstanding_amount: new Prisma.Decimal('500.00'),
        installments: 4,
      },
    ];
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValue(rows),
    };
    const scope = { where: vi.fn(() => ({ organizationId: 'organization-a' })) };
    const service = new DashboardService(prisma as never, scope as never);

    const result = await service.summary('all');
    const query = prisma.$queryRaw.mock.calls[0]?.[0] as Prisma.Sql;

    expect(result).toEqual(
      expect.objectContaining({
        period: 'all',
        bucket: 'year',
        monthlyReceivables: [
          expect.objectContaining({ month: '2020-01-01', dueAmount: '2500.0000' }),
        ],
      }),
    );
    expect(query.sql).toContain("INTERVAL '1 year'");
    expect(query.sql).toContain("date_trunc('year', i.due_date)");
    expect(query.sql).not.toContain('AND i.due_date >= date_trunc');
  });
});
