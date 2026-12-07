import type { AuthenticatedActor } from '@livio/shared';
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { CsvExportService } from './csv-export.service';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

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
