import { BadRequestException } from '@nestjs/common';
import type { AuthenticatedActor } from '@livio/shared';
import { describe, expect, it, vi } from 'vitest';
import { REQUIRED_PERMISSION_KEY } from '../auth/require-permission.decorator';
import { MattersController } from './matters.controller';
import { MattersService } from './matters.service';
import { createMatterSchema } from './matter.schemas';

const actor: AuthenticatedActor = {
  userId: 'user-a',
  sessionId: 'session-a',
  organizationId: 'org-a',
  permissions: [],
};

const objectiveMatter = createMatterSchema.parse({
  clientId: '11111111-1111-4111-8111-111111111111',
  pipelineId: '22222222-2222-4222-8222-222222222222',
  reference: 'COB-OBJ-1',
  title: 'Solicitar documentos',
  collectionObjective: { description: 'Aguardar documentos sem negociar valor.' },
});

function pipelineTransferFixture() {
  const before = {
    id: 'matter-a',
    pipelineId: 'pipeline-a',
    currentStageId: 'stage-a',
    currentStage: { isActive: true, pipelineId: 'pipeline-a' },
  };
  const destination = { id: 'stage-b', pipelineId: 'pipeline-b' };
  const after = { ...before, pipelineId: destination.pipelineId, currentStageId: destination.id };
  const transaction = {
    matter: {
      findFirst: vi.fn().mockResolvedValue(before),
      update: vi.fn().mockResolvedValue(after),
    },
    pipelineStage: { findFirst: vi.fn().mockResolvedValue(destination) },
    matterStageHistory: { create: vi.fn().mockResolvedValue({ id: 'history-a' }) },
  };
  const prisma = {
    $transaction: vi.fn(async (operation: (tx: unknown) => unknown) => operation(transaction)),
  };
  const audit = { record: vi.fn() };
  return {
    before,
    destination,
    after,
    transaction,
    prisma,
    audit,
    service: new MattersService(prisma as never, audit as never),
  };
}

describe('Transferência de pipeline no cadastro do processo', () => {
  it('grava pipeline, primeira etapa ativa, histórico e auditoria na mesma transação serializável', async () => {
    const { service, before, destination, after, transaction, prisma, audit } =
      pipelineTransferFixture();
    await expect(
      service.update(actor, before.id, { pipelineId: destination.pipelineId }),
    ).resolves.toEqual(after);

    expect(prisma.$transaction).toHaveBeenCalledExactlyOnceWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
    expect(transaction.pipelineStage.findFirst).toHaveBeenCalledExactlyOnceWith({
      where: {
        organizationId: actor.organizationId,
        pipelineId: destination.pipelineId,
        isActive: true,
        pipeline: { organizationId: actor.organizationId, isActive: true },
      },
      orderBy: { position: 'asc' },
      select: { id: true, pipelineId: true },
    });
    expect(transaction.matter.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: before.id, organizationId: actor.organizationId, deletedAt: null },
      data: { pipelineId: destination.pipelineId, currentStageId: destination.id },
    });
    expect(transaction.matterStageHistory.create).toHaveBeenCalledExactlyOnceWith({
      data: {
        organizationId: actor.organizationId,
        matterId: before.id,
        fromStageId: before.currentStageId,
        toStageId: destination.id,
        movedById: actor.userId,
      },
    });
    expect(audit.record).toHaveBeenNthCalledWith(
      1,
      transaction,
      expect.objectContaining({ action: 'UPDATE' }),
    );
    expect(audit.record).toHaveBeenNthCalledWith(
      2,
      transaction,
      expect.objectContaining({ action: 'MOVE', metadata: { historyId: 'history-a' } }),
    );
  });

  it('mantém o processo quando o pipeline não tem etapa disponível', async () => {
    const { service, before, destination, transaction, audit } = pipelineTransferFixture();
    transaction.pipelineStage.findFirst.mockResolvedValue(null);

    await expect(
      service.update(actor, before.id, { pipelineId: destination.pipelineId }),
    ).rejects.toThrow('Pipeline sem etapa ativa disponível');
    expect(transaction.matter.update).not.toHaveBeenCalled();
    expect(transaction.matterStageHistory.create).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('preserva a etapa ativa e não duplica o histórico se repetir o pipeline', async () => {
    const { service, before, transaction } = pipelineTransferFixture();
    await service.update(actor, before.id, { pipelineId: before.pipelineId, priority: 'HIGH' });

    expect(transaction.matter.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { priority: 'HIGH' } }),
    );
    expect(transaction.pipelineStage.findFirst).not.toHaveBeenCalled();
    expect(transaction.matterStageHistory.create).not.toHaveBeenCalled();
  });

  it('recoloca na primeira etapa ativa um processo com etapa antiga desativada', async () => {
    const { service, before, transaction } = pipelineTransferFixture();
    transaction.matter.findFirst.mockResolvedValue({
      ...before,
      currentStage: { ...before.currentStage, isActive: false },
    });
    transaction.pipelineStage.findFirst.mockResolvedValue({
      id: 'stage-new',
      pipelineId: before.pipelineId,
    });
    await service.update(actor, before.id, { pipelineId: before.pipelineId });

    expect(transaction.matter.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { pipelineId: before.pipelineId, currentStageId: 'stage-new' },
      }),
    );
    expect(transaction.matterStageHistory.create).toHaveBeenCalledOnce();
  });
});

describe('MattersService converte oportunidades sem duplicar o cadastro', () => {
  function conversionFixture() {
    const registry = pipelineTransferFixture();
    const { before, destination, transaction } = registry;
    const opportunity = {
      ...before,
      clientId: 'client-a',
      status: 'LEAD',
      pipeline: { kind: 'COMMERCIAL', organizationId: actor.organizationId },
      client: { organizationId: actor.organizationId, deletedAt: null },
      lostReason: null,
    };
    const converted = {
      ...opportunity,
      pipelineId: destination.pipelineId,
      currentStageId: destination.id,
      status: 'ACTIVE',
    };
    transaction.matter.findFirst.mockResolvedValue(opportunity);
    transaction.matter.update.mockResolvedValue(converted);
    return { ...registry, opportunity, converted, input: { pipelineId: destination.pipelineId } };
  }

  it('exige autorização explícita de edição de processos', () => {
    expect(Reflect.getMetadata(REQUIRED_PERMISSION_KEY, MattersController.prototype.convert)).toBe(
      'matters:update',
    );
  });

  it('preserva o registro, o cliente e a origem no histórico e na auditoria serializável', async () => {
    const { service, input, opportunity, converted, transaction, prisma, audit } =
      conversionFixture();
    await expect(service.convert(actor, opportunity.id, input)).resolves.toEqual(converted);
    expect(prisma.$transaction).toHaveBeenCalledExactlyOnceWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
    const where = { id: opportunity.id, organizationId: actor.organizationId, deletedAt: null };
    expect(transaction.matter.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where }));
    expect(transaction.pipelineStage.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          organizationId: actor.organizationId,
          pipelineId: input.pipelineId,
          isActive: true,
          pipeline: { organizationId: actor.organizationId, isActive: true, kind: 'LEGAL' },
        },
        orderBy: { position: 'asc' },
      }),
    );
    expect(transaction.matter.update).toHaveBeenCalledExactlyOnceWith({
      where,
      data: {
        pipelineId: converted.pipelineId,
        currentStageId: converted.currentStageId,
        status: 'ACTIVE',
      },
    });
    expect(transaction.matterStageHistory.create).toHaveBeenCalledExactlyOnceWith({
      data: {
        organizationId: actor.organizationId,
        matterId: opportunity.id,
        fromStageId: opportunity.currentStageId,
        toStageId: converted.currentStageId,
        movedById: actor.userId,
        reason: 'Oportunidade convertida em processo jurídico',
      },
    });
    expect(audit.record).toHaveBeenNthCalledWith(
      1,
      transaction,
      expect.objectContaining({
        action: 'UPDATE',
        before: { pipelineId: opportunity.pipelineId, status: 'LEAD' },
        after: { pipelineId: converted.pipelineId, status: 'ACTIVE' },
        metadata: { operation: 'COMMERCIAL_CONVERSION' },
      }),
    );
    expect(audit.record).toHaveBeenNthCalledWith(
      2,
      transaction,
      expect.objectContaining({ action: 'MOVE', metadata: { historyId: 'history-a' } }),
    );
  });

  it('barra um cliente do portal mesmo se ele tiver permissão de editar', async () => {
    const { service, input, opportunity, prisma } = conversionFixture();
    await expect(
      service.convert(
        { ...actor, clientId: opportunity.clientId, permissions: ['matters:update'] },
        opportunity.id,
        input,
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['sem vínculo na organização', null, 404],
    ['já convertido', { pipeline: { kind: 'LEGAL', organizationId: actor.organizationId } }, 409],
    ['suspenso', { status: 'SUSPENDED' }, 409],
    ['encerrado', { status: 'CLOSED' }, 409],
    ['perdido', { lostReason: 'Proposta recusada' }, 409],
    [
      'cliente arquivado',
      { client: { organizationId: actor.organizationId, deletedAt: new Date() } },
      409,
    ],
  ])('não grava conversão em caso %s', async (_name, change, status) => {
    const { service, input, opportunity, transaction, audit } = conversionFixture();
    transaction.matter.findFirst.mockResolvedValue(change ? { ...opportunity, ...change } : null);
    await expect(service.convert(actor, opportunity.id, input)).rejects.toMatchObject({ status });
    expect(transaction.pipelineStage.findFirst).not.toHaveBeenCalled();
    expect(transaction.matter.update).not.toHaveBeenCalled();
    expect(transaction.matterStageHistory.create).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('nega destino fora da organização, comercial ou sem etapa ativa', async () => {
    const { service, input, opportunity, transaction, audit } = conversionFixture();
    transaction.pipelineStage.findFirst.mockResolvedValue(null);
    await expect(service.convert(actor, opportunity.id, input)).rejects.toMatchObject({
      status: 404,
    });
    expect(transaction.matter.update).not.toHaveBeenCalled();
    expect(transaction.matterStageHistory.create).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });
});

describe('MattersService collection objectives', () => {
  it('returns the assigned lawyer name scoped to the matter organization', async () => {
    const matter = { id: 'matter-a', responsibleLawyerId: 'lawyer-a' };
    const findMany = vi.fn().mockResolvedValue([{ id: 'lawyer-a', fullName: 'Advogada A' }]);
    const prisma = {
      $transaction: vi.fn().mockResolvedValue([[matter], 1]),
      matter: {
        findMany: vi.fn().mockResolvedValue([matter]),
        count: vi.fn().mockResolvedValue(1),
      },
      user: { findMany },
    };
    const service = new MattersService(prisma as never, {} as never);

    const result = await service.list(actor, { page: 1, pageSize: 25 });

    expect(result.items[0]).toMatchObject({
      id: 'matter-a',
      responsibleLawyer: { id: 'lawyer-a', fullName: 'Advogada A' },
    });
    expect(findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['lawyer-a'] },
        organizationId: 'org-a',
        status: 'ACTIVE',
        deletedAt: null,
      },
      select: { id: true, fullName: true },
    });
  });

  it('lists only active lawyers from the authenticated organization', async () => {
    const findMany = vi.fn().mockResolvedValue([{ id: 'lawyer-a', fullName: 'Advogada A' }]);
    const service = new MattersService({ user: { findMany } } as never, {} as never);

    await expect(service.listResponsibleLawyers(actor)).resolves.toEqual([
      { id: 'lawyer-a', fullName: 'Advogada A' },
    ]);
    expect(findMany).toHaveBeenCalledWith({
      where: {
        organizationId: 'org-a',
        status: 'ACTIVE',
        clientId: null,
        deletedAt: null,
        roles: { some: { role: { organizationId: 'org-a', key: 'lawyer' } } },
      },
      select: { id: true, fullName: true },
      orderBy: { fullName: 'asc' },
    });
  });

  it('rejects assigning a non-lawyer as the responsible lawyer', async () => {
    const userFindFirst = vi.fn().mockResolvedValue(null);
    const prisma = {
      user: { count: vi.fn().mockResolvedValue(1), findFirst: userFindFirst },
      client: { findFirst: vi.fn().mockResolvedValue({ id: 'client-a' }) },
      $transaction: vi.fn(),
    };
    const service = new MattersService(prisma as never, { record: vi.fn() } as never);
    const input = createMatterSchema.parse({
      clientId: '11111111-1111-4111-8111-111111111111',
      responsibleLawyerId: '22222222-2222-4222-8222-222222222222',
      reference: 'PROC-INVALID-LAWYER',
      title: 'Processo com responsável inválido',
    });

    await expect(service.create(actor, input)).rejects.toMatchObject({
      message: 'Advogado responsável inválido',
    });
    expect(userFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: 'org-a',
          roles: { some: { role: { organizationId: 'org-a', key: 'lawyer' } } },
        }),
      }),
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('stores the non-financial objective on a collection matter and audits it', async () => {
    const matter = { id: 'matter-a' };
    const create = vi.fn().mockResolvedValue(matter);
    const transaction = { matter: { create } };
    const prisma = {
      client: { findFirst: vi.fn().mockResolvedValue({ id: 'client-a' }) },
      pipeline: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce({ id: 'pipeline-a' })
          .mockResolvedValueOnce({ kind: 'COLLECTION' }),
      },
      $transaction: vi.fn(async (operation: (tx: unknown) => unknown) => operation(transaction)),
    };
    const audit = { record: vi.fn() };
    const service = new MattersService(prisma as never, audit as never);

    await expect(service.create(actor, objectiveMatter)).resolves.toBe(matter);
    expect(create.mock.calls[0]![0].data.customFields).toEqual({
      collectionObjective: {
        kind: 'NON_FINANCIAL',
        description: 'Aguardar documentos sem negociar valor.',
      },
    });
    expect(audit.record).toHaveBeenCalledOnce();
  });

  it('rejects a non-financial collection objective in a non-collection pipeline', async () => {
    const prisma = {
      client: { findFirst: vi.fn().mockResolvedValue({ id: 'client-a' }) },
      pipeline: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce({ id: 'pipeline-a' })
          .mockResolvedValueOnce({ kind: 'LEGAL' }),
      },
      $transaction: vi.fn(),
    };
    const service = new MattersService(prisma as never, { record: vi.fn() } as never);

    await expect(service.create(actor, objectiveMatter)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('builds a permission-scoped chronological matter timeline', async () => {
    const older = new Date('2026-08-01T12:00:00.000Z');
    const newer = new Date('2026-10-01T12:00:00.000Z');
    const prisma = {
      matter: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'matter-a',
          reference: 'PROC-1',
          title: 'Acompanhamento',
          courtNumberNormalized: '0001234',
          area: 'Criminal',
          status: 'ACTIVE',
          client: { id: 'client-a', displayName: 'Marina Souza' },
          parties: [],
          pipeline: null,
          currentStage: null,
          stageHistory: [
            {
              id: 'movement-a',
              fromStage: null,
              toStage: { name: 'Cadastro' },
              reason: null,
              movedAt: older,
            },
          ],
        }),
      },
      task: { findMany: vi.fn().mockResolvedValue([]) },
      calendarEvent: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'hearing-a',
            title: 'Audiência de instrução',
            type: 'HEARING',
            status: 'SCHEDULED',
            startsAt: newer,
            createdAt: older,
          },
        ]),
      },
      internalNote: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ id: 'note-a', body: 'Preparar documentos', createdAt: newer }]),
      },
      document: {
        findMany: vi
          .fn()
          .mockResolvedValue([
            { id: 'document-a', title: 'Procuração', category: 'PROCURACAO', createdAt: older },
          ]),
      },
      clientMessage: { findMany: vi.fn().mockResolvedValue([]) },
    };
    const service = new MattersService(prisma as never, {} as never);
    const timelineActor: AuthenticatedActor = {
      ...actor,
      permissions: ['matters:view', 'tasks:view', 'calendar:view', 'notes:view', 'documents:view'],
    };

    const result = await service.timeline(timelineActor, 'matter-a');

    expect(result.matter).toMatchObject({
      reference: 'PROC-1',
      client: { displayName: 'Marina Souza' },
    });
    expect(result.entries.map(({ type }) => type)).toEqual([
      'HEARING',
      'NOTE',
      'STAGE',
      'DOCUMENT',
    ]);
    expect(prisma.internalNote.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ organizationId: 'org-a', matterId: 'matter-a' }),
      }),
    );
  });
});
