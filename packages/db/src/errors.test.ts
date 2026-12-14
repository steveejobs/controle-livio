import { describe, expect, it } from 'vitest';
import { Prisma } from './generated/client';
import { isTransactionConflict, matchesUniqueConstraint, postgresErrorCode } from './errors';

const expected = {
  fieldNames: ['tax_id_normalized', 'taxIdNormalized'],
  indexName: 'clients_organization_id_tax_id_normalized_key',
};
const conflict = (meta: Record<string, unknown>, code = 'P2002') =>
  new Prisma.PrismaClientKnownRequestError('Synthetic conflict', {
    code,
    clientVersion: '7.10.1',
    meta,
  });

describe('PostgreSQL SQLSTATE across Prisma drivers', () => {
  it.each(['40001', '40P01', '42501', '23514'])('preserves SQLSTATE %s', (code) => {
    expect(postgresErrorCode(conflict({ code }, 'P2010'))).toBe(code);
    expect(
      postgresErrorCode(
        conflict({ code: 'N/A', driverAdapterError: { cause: { originalCode: code } } }, 'P2010'),
      ),
    ).toBe(code);
  });
  it.each([
    undefined,
    null,
    {},
    { code: 'P2010' },
    conflict({ code: 'secret-data', driverAdapterError: { cause: null } }),
  ])('does not expose unrelated error data: %j', (error) => {
    expect(postgresErrorCode(error)).toBeUndefined();
  });
});

describe('commit-time PostgreSQL adapter conflicts', () => {
  const raw = (originalCode: string, kind = 'TransactionWriteConflict') =>
    Object.assign(new Error(kind), { name: 'DriverAdapterError', cause: { kind, originalCode } });
  it.each(['40001', '40P01'])('recognizes a raw adapter rollback SQLSTATE %s', (code) => {
    expect(postgresErrorCode(raw(code))).toBe(code);
    expect(isTransactionConflict(raw(code))).toBe(true);
  });
  it.each([
    raw('08006'),
    raw('40001', 'ConnectionClosed'),
    raw('23505'),
    {
      name: 'DriverAdapterError',
      cause: { kind: 'TransactionWriteConflict', originalCode: '40001' },
    },
    new Error('40001'),
    conflict({ code: '40001' }, 'P2028'),
  ])('does not retry an unrelated or ambiguous failure', (error) => {
    expect(isTransactionConflict(error)).toBe(false);
  });
});

describe('unique constraint compatibility across Prisma drivers', () => {
  it.each([
    { target: ['organization_id', 'tax_id_normalized'] },
    { target: ['taxIdNormalized'] },
    { driverAdapterError: { cause: { constraint: { fields: ['tax_id_normalized'] } } } },
    { driverAdapterError: { cause: { constraint: { index: expected.indexName } } } },
  ])('recognizes reviewed column/index metadata: %j', (meta) => {
    expect(matchesUniqueConstraint(conflict(meta), expected)).toBe(true);
  });

  it.each([
    { target: ['email'] },
    { driverAdapterError: { cause: { constraint: { index: expected.indexName + '_other' } } } },
    { driverAdapterError: { cause: null } },
    {},
  ])('never reclassifies an unrelated or malformed constraint: %j', (meta) => {
    expect(matchesUniqueConstraint(conflict(meta), expected)).toBe(false);
  });

  it('requires the Prisma unique-violation code and a real Prisma error', () => {
    expect(
      matchesUniqueConstraint(conflict({ target: ['tax_id_normalized'] }, 'P2003'), expected),
    ).toBe(false);
    expect(
      matchesUniqueConstraint({ code: 'P2002', meta: { target: ['tax_id_normalized'] } }, expected),
    ).toBe(false);
  });
});
