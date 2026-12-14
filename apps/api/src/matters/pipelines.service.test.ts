import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedActor } from '@livio/shared';
import { describe, expect, it, vi } from 'vitest';
import { PipelinesService } from './pipelines.service';

const viewer: AuthenticatedActor = {
  organizationId: 'org-a',
  userId: 'user-a',
  sessionId: 'session-a',
  permissions: ['pipelines:view'],
};

describe('Listagem de etapas do pipeline', () => {
  const setup = () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const service = new PipelinesService({ pipeline: { findMany } } as never, {} as never);
    return { findMany, service };
  };

  it('preserva a listagem operacional de etapas ativas', async () => {
    const { findMany, service } = setup();
    await service.list(viewer);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: viewer.organizationId, isActive: true },
        include: { stages: { where: { isActive: true }, orderBy: { position: 'asc' } } },
      }),
    );
  });

  it('limita a consulta de etapas inativas à administração da organização', async () => {
    const { findMany, service } = setup();
    expect(() => service.list(viewer, true)).toThrow(ForbiddenException);
    expect(findMany).not.toHaveBeenCalled();
    await service.list(
      { ...viewer, permissions: [...viewer.permissions, 'pipelines:manage'] },
      true,
    );
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId: viewer.organizationId, isActive: true },
        include: { stages: { orderBy: { position: 'asc' } } },
      }),
    );
  });
});
