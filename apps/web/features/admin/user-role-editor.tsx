'use client';

import { systemRoleKeys } from '@livio/shared';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { api, ApiError } from '../../lib/api';
import { PortalClientField } from './portal-client-field';

export type AdminRole = { id: string; key: string; name: string };
export type AdminUser = {
  id: string;
  fullName?: string;
  name?: string;
  email: string;
  status: string;
  clientId?: string | null;
  roles?: Array<{ role: AdminRole }>;
};

const staffRoles: readonly string[] = systemRoleKeys.filter((key) => key !== 'client');

export function UserRoleEditor({
  user,
  roles,
  canViewClients,
  onCancel,
  onSaved,
}: {
  user: AdminUser;
  roles: readonly AdminRole[];
  canViewClients: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [roleIds, setRoleIds] = useState(() => user.roles?.map(({ role }) => role.id) ?? []);
  const [clientId, setClientId] = useState(user.clientId ?? '');
  const [removeBinding, setRemoveBinding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const selected = roles.filter(({ id }) => roleIds.includes(id));
  const portal = selected.some(({ key }) => key === 'client');
  const needsClient = portal && !selected.some(({ key }) => staffRoles.includes(key));

  useEffect(() => {
    heading.current?.focus();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api(`/admin/users/${user.id}/roles`, {
        method: 'PATCH',
        body: JSON.stringify({
          roleIds,
          ...(needsClient ? { clientId } : removeBinding ? { clientId: null } : {}),
        }),
      });
      onSaved();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Não foi possível atualizar os perfis.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="surface form-grid"
      aria-labelledby={headingId}
      onSubmit={(event) => void save(event)}
    >
      <h2 id={headingId} tabIndex={-1} ref={heading} className="form-wide">
        Perfis de {user.fullName ?? user.email}
      </h2>
      <fieldset className="service-selection form-wide" disabled={busy}>
        <legend>Perfis de acesso</legend>
        {roles.map((role) => (
          <label key={role.id} className="checkbox-label">
            <input
              type="checkbox"
              checked={roleIds.includes(role.id)}
              onChange={(event) => {
                const enabled = event.target.checked;
                setRoleIds((current) =>
                  enabled ? [...current, role.id] : current.filter((id) => id !== role.id),
                );
              }}
            />
            {role.name}
          </label>
        ))}
      </fieldset>
      {portal && !needsClient && (
        <p className="section-note form-wide">
          Ao combinar Cliente com um perfil profissional, prevalece o acesso profissional.
        </p>
      )}
      {needsClient && (
        <PortalClientField
          clientId={clientId}
          onSelect={setClientId}
          canViewClients={canViewClients}
          disabled={busy}
        />
      )}
      {!needsClient && user.clientId && (
        <label className="form-wide checkbox-label">
          <input
            type="checkbox"
            checked={removeBinding}
            onChange={(event) => setRemoveBinding(event.target.checked)}
            disabled={busy}
          />
          Remover vínculo com o cliente
        </label>
      )}
      {error && (
        <p className="notice notice-error form-wide" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions form-wide">
        <button
          className="primary"
          disabled={busy || !selected.length || (needsClient && (!canViewClients || !clientId))}
        >
          {busy ? 'Salvando…' : 'Salvar perfis'}
        </button>
        <button type="button" className="secondary" disabled={busy} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
