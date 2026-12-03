import { describe, expect, it } from 'vitest';
import {
  convertMatterSchema,
  createMatterSchema,
  createStageSchema,
  updateMatterSchema,
  updateStageSchema,
} from './matter.schemas';

const validMatter = {
  clientId: '11111111-1111-4111-8111-111111111111',
  reference: 'COB-001',
  title: 'Negociar documentação',
  labels: [],
};

describe('Conversão comercial', () => {
  it('aceita somente a identificação do pipeline de destino', () => {
    const payload = { pipelineId: '22222222-2222-4222-8222-222222222222' };
    expect(convertMatterSchema.parse(payload)).toEqual(payload);
    expect(convertMatterSchema.safeParse({ pipelineId: 'outra' }).success).toBe(false);
    expect(
      convertMatterSchema.safeParse({ ...payload, clientId: validMatter.clientId }).success,
    ).toBe(false);
  });
});

describe('Atualizações parciais do CRM', () => {
  it('mantém estado e confidencialidade quando um processo recebe outro título', () => {
    expect(createMatterSchema.parse(validMatter)).toMatchObject({
      status: 'LEAD',
      priority: 'MEDIUM',
      labels: [],
      confidential: false,
    });
    expect(updateMatterSchema.parse({ title: 'Novo título' })).toEqual({ title: 'Novo título' });
    expect(updateMatterSchema.parse({ confidential: false, labels: [] })).toEqual({
      confidential: false,
      labels: [],
    });
  });

  it('mantém a marca de etapa terminal ao renomear ou alterar a atividade', () => {
    expect(createStageSchema.parse({ name: 'Nova etapa', position: 0 })).toMatchObject({
      isTerminal: false,
    });
    expect(updateStageSchema.parse({ name: 'Renomeada', isActive: false })).toEqual({
      name: 'Renomeada',
      isActive: false,
    });
  });
});

describe('collection objective validation', () => {
  it('accepts an objective description without requiring or creating a financial amount', () => {
    const result = createMatterSchema.safeParse({
      ...validMatter,
      pipelineId: '22222222-2222-4222-8222-222222222222',
      collectionObjective: {
        description: 'Obter os documentos pendentes para concluir a cobrança.',
      },
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).not.toHaveProperty('amount');
  });

  it('requires a useful description when the objective option is confirmed', () => {
    expect(
      createMatterSchema.safeParse({ ...validMatter, collectionObjective: { description: ' ' } })
        .success,
    ).toBe(false);
  });
});
