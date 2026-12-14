import { Prisma } from './generated/client';

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function postgresErrorCode(error: unknown): string | undefined {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
    // A commit-time pg adapter conflict can escape the Prisma known-error wrapper.
    // Accept only the observed rollback-class errors, never unknown failures or timeouts.
    if (!(error instanceof Error) || error.name !== 'DriverAdapterError') return undefined;
    const cause = record(record(error)?.cause);
    if (cause?.kind !== 'TransactionWriteConflict') return undefined;
    const code = cause.originalCode;
    return code === '40001' || code === '40P01' ? code : undefined;
  }
  const adapter = record(error.meta?.driverAdapterError);
  const cause = record(adapter?.cause);
  for (const value of [error.meta?.code, cause?.originalCode]) {
    if (typeof value === 'string' && /^[0-9A-Z]{5}$/.test(value)) return value;
  }
  return undefined;
}

export function isTransactionConflict(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2034') return true;
    if (error.code !== 'P2010') return false;
  }
  return ['40001', '40P01'].includes(postgresErrorCode(error) ?? '');
}

export function matchesUniqueConstraint(
  error: unknown,
  expected: { fieldNames: readonly string[]; indexName: string },
): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002')
    return false;
  const adapter = record(error.meta?.driverAdapterError);
  const cause = record(adapter?.cause);
  const constraint = record(cause?.constraint);
  const target = error.meta?.target;
  const fields = Array.isArray(target) ? target : constraint?.fields;
  if (
    Array.isArray(fields) &&
    fields.some(
      (field: unknown) => typeof field === 'string' && expected.fieldNames.includes(field),
    )
  )
    return true;
  const index = typeof target === 'string' ? target : constraint?.index;
  return index === expected.indexName;
}
