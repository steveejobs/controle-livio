import { describe, expect, it } from 'vitest';
import { buildTourSteps } from './product-tour';

describe('mini tour guiado', () => {
  it('inclui apenas os módulos permitidos para o perfil de secretaria', () => {
    const steps = buildTourSteps([
      'dashboard',
      'clients',
      'matters',
      'documents',
      'tasks',
      'calendar',
      'notifications',
    ]);
    const ids = steps.map((step) => step.id);
    expect(ids[0]).toBe('welcome');
    expect(ids).toContain('clients');
    expect(ids).toContain('tasks');
    expect(ids).not.toContain('finance');
    expect(ids).not.toContain('admin');
    expect(ids).not.toContain('audit');
    expect(ids).not.toContain('portal');
  });

  it('monta o roteiro enxuto para o portal do cliente', () => {
    const steps = buildTourSteps(['portal', 'documents']);
    expect(steps.map((step) => step.id)).toEqual(['welcome', 'portal', 'documents']);
  });
});
