import type { AuthenticatedActor } from '@livio/shared';
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { CsvExportService } from './csv-export.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { reportPageQuerySchema } from './report.schemas';

const actor: AuthenticatedActor = {
  userId: 'user',
  sessionId: 'session',
  organizationId: 'org-report',
  permissions: [],
};

describe('relatórios e exportação', () => {
  it('separa base de caixa e filtra contratos pelo tenant', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const service = new ReportsService({ contract: { findMany } } as never);
    await expect(service.activeContracts(actor)).resolves.toEqual({
      basis: 'estado_contratual',
      rows: [],
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: 'org-report', status: 'ACTIVE' }),
      }),
    );
  });

  it('paginates complete reports without truncating the CSV export', async () => {
    const service = new ReportsService({} as never);
    const rows = Array.from({ length: 120 }, (_, i) => ({
      currency: 'BRL',
      reference: 'QA-' + (i + 1),
    }));
    vi.spyOn(service, 'run').mockResolvedValue({ basis: 'qa', rows });
    const controller = new ReportsController(service, new CsvExportService());
    const page = await controller.page(
      actor,
      'overdue',
      reportPageQuerySchema.parse({ page: '3', pageSize: '50' }),
    );
    expect(page).toMatchObject({ total: 120, page: 3, pageSize: 50, pages: 3 });
    expect(page.rows).toEqual(rows.slice(100));
    const response = { setHeader: vi.fn(), send: vi.fn() };
    await controller.exportCsv(actor, 'overdue', { groupBy: 'day' }, response as never);
    expect(response.send.mock.calls[0]?.[0]).toContain('QA-120');
    expect(String(response.send.mock.calls[0]?.[0]).split(/\r?\n/).filter(Boolean)).toHaveLength(
      121,
    );
  });

  it('rejects invalid pagination and inverted report dates', async () => {
    expect(reportPageQuerySchema.safeParse({ page: '0' }).success).toBe(false);
    expect(reportPageQuerySchema.safeParse({ pageSize: '101' }).success).toBe(false);
    const page = vi.fn();
    const controller = new ReportsController({ page } as never, new CsvExportService());
    await expect(
      controller.page(actor, 'cash-flow', reportPageQuerySchema.parse({})),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      controller.page(
        actor,
        'cash-flow',
        reportPageQuerySchema.parse({
          from: '2026-11-01',
          to: '2026-10-01',
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(page).not.toHaveBeenCalled();
  });

  it('neutraliza fórmulas e preserva CSV válido', () => {
    const csv = new CsvExportService().exportCsv([
      { nome: '=HYPERLINK("https://invalid")', valor: '-10', seguro: 'texto, normal' },
    ]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("'=HYPERLINK");
    expect(csv).toContain("'-10");
    expect(csv).toContain('"texto, normal"');
  });

  it('recusa exportação CSV com período invertido antes de consultar o ledger', async () => {
    const run = vi.fn().mockResolvedValue({ rows: [] });
    const controller = new ReportsController({ run } as never, new CsvExportService());
    const response = { setHeader: vi.fn(), send: vi.fn() };
    await expect(
      controller.exportCsv(
        actor,
        'received',
        { from: new Date('2026-11-01'), to: new Date('2026-10-01'), groupBy: 'month' },
        response as never,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(run).not.toHaveBeenCalled();
    expect(response.send).not.toHaveBeenCalled();
  });
});
