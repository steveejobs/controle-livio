import { describe, expect, it } from 'vitest';
import { buildTourSteps } from './product-tour';

describe('mini tour guiado', () => {
  it('inclui apenas os módulos permitidos para o perfil de secretaria', () => {
    const steps = buildTourSteps(
      ['dashboard', 'clients', 'matters', 'documents', 'tasks', 'calendar', 'notifications'],
      false,
    );
    const ids = steps.map((step) => step.id);
    expect(ids[0]).toBe('search');
    expect(ids).toContain('dashboard');
    expect(ids).toContain('clients');
    expect(ids).toContain('tasks');
    expect(ids).not.toContain('finance');
    expect(ids).not.toContain('admin');
    expect(ids).not.toContain('admin-alerts');
    expect(ids).not.toContain('audit');
    expect(ids).not.toContain('portal');
  });

  it('inclui o passo dedicado de resumo de acessos e auditoria para administrador', () => {
    const steps = buildTourSteps(['dashboard', 'clients', 'admin', 'audit'], true);
    const ids = steps.map((step) => step.id);
    expect(ids).toContain('admin');
    expect(ids).toContain('admin-alerts');
    expect(ids).toContain('audit');
  });

  it('monta o roteiro enxuto para o portal do cliente sem busca global', () => {
    const steps = buildTourSteps(['portal', 'documents'], false);
    expect(steps.map((step) => step.id)).toEqual(['portal', 'documents']);
  });
});
