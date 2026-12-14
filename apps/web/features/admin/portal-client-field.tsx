'use client';

import { ClientSelectField, type ClientSelectOption } from '../shared/client-select-field';
import { useApiData } from '../shared/use-api-data';
import { usePaginatedData } from '../shared/use-paginated-data';

export function PortalClientField({
  clientId,
  onSelect,
  canViewClients,
  disabled,
}: {
  clientId: string;
  onSelect: (id: string) => void;
  canViewClients: boolean;
  disabled: boolean;
}) {
  const clients = usePaginatedData<ClientSelectOption>(
    canViewClients ? '/clients' : undefined,
    100,
  );
  const items = clients.data?.items;
  const selected = useApiData<ClientSelectOption>(
    canViewClients && clientId && !items?.some(({ id }) => id === clientId)
      ? `/clients/${clientId}`
      : undefined,
  );

  return (
    <>
      <ClientSelectField
        items={selected.data ? [selected.data, ...(items ?? [])] : items}
        loading={clients.loading && !items}
        error={clients.error?.message}
        onRetry={clients.retry}
        canListClients={canViewClients}
        required
        value={clientId}
        onChange={(event) => onSelect(event.target.value)}
        disabled={disabled || !canViewClients}
      />
      {clients.data && clients.data.items.length < clients.data.total && (
        <button
          type="button"
          className="secondary"
          disabled={disabled || clients.loading}
          onClick={clients.loadMore}
        >
          Carregar mais clientes
        </button>
      )}
    </>
  );
}
