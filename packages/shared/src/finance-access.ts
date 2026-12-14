export function canAccessFinance(permissions: readonly string[]) {
  return ['receivables:view', 'payments:view', 'expenses:view', 'receipts:approve'].some((code) =>
    permissions.includes(code),
  );
}
