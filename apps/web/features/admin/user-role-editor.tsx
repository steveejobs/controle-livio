'use client';

import {
  systemRoleKeys,
  isIndividualRole,
  missingIndividualPermissions,
  type PermissionCode,
} from '@livio/shared';
import {
  IndividualPermissionPicker,
  individualCodesFromRoles,
} from './individual-permission-picker';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { api, ApiError } from '../../lib/api';
import { PortalClientField } from './portal-client-field';

export type AdminRole = {
  id: string;
  key: string;
  name: string;
  permissions?: Array<{ permission: { resource: string; action: string } }>;
};
export type AdminUser = {
  id: string;
  fullName?: string;
  name?: string;
  email: string;
  status: string;
  clientId?: string | null;
  lastLoginAt?: string | null;
  roles?: Array<{ role: AdminRole }>;
};

const staffRoles: readonly string[] = systemRoleKeys.filter((key) => key !== 'client');

export function UserRoleEditor({
  user,
  roles,
  canViewClients,
  canPersonalize,
  onCancel,
  onSaved,
}: {
  user: AdminUser;
  roles: readonly AdminRole[];
  canViewClients: boolean;
  canPersonalize: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const assignedRoles = (user.roles ?? []).map(
    ({ role }) => roles.find((entry) => entry.id === role.id) ?? role,
  );
  const canEditIndividual =
    canPersonalize &&
    !user.clientId &&
    !assignedRoles.some((role) => ['administrator', 'client'].includes(role.key));
  const [individual, setIndividual] = useState(
    () => canEditIndividual && assignedRoles.some((role) => isIndividualRole(role.key)),
  );
  const [individualCodes, setIndividualCodes] = useState<PermissionCode[]>(() =>
    individualCodesFromRoles(assignedRoles),
  );
  const [roleIds, setRoleIds] = useState(() =>
    assignedRoles.filter((role) => !isIndividualRole(role.key)).map((role) => role.id),
  );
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
    if (
      individual &&
      (!canEditIndividual ||
        !individualCodes.length ||
        missingIndividualPermissions(individualCodes).length)
    )
      return;
    setBusy(true);
    setError(undefined);
    try {
      await api(`/admin/users/${user.id}/roles`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...(individual
            ? { roleIds: [], individualPermissions: individualCodes }
            : {
                roleIds,
                ...(needsClient ? { clientId } : removeBinding ? { clientId: null } : {}),
              }),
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
      {canEditIndividual && (
        <label className="checkbox-label form-wide">
          <input
            type="checkbox"
            checked={individual}
            disabled={busy}
            onChange={(event) => {
              if (event.target.checked && !assignedRoles.some((role) => isIndividualRole(role.key)))
                setIndividualCodes(individualCodesFromRoles(selected));
              setIndividual(event.target.checked);
            }}
          />
          Personalizar permissões deste profissional
        </label>
      )}
      {individual ? (
        <IndividualPermissionPicker
          value={individualCodes}
          onChange={setIndividualCodes}
          disabled={busy}
        />
      ) : (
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
      )}
      {!individual && portal && !needsClient && (
        <p className="section-note form-wide">
          Ao combinar Cliente com um perfil profissional, prevalece o acesso profissional.
        </p>
      )}
      {!individual && needsClient && (
        <PortalClientField
          clientId={clientId}
          onSelect={setClientId}
          canViewClients={canViewClients}
          disabled={busy}
        />
      )}
      {!individual && !needsClient && user.clientId && (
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
          disabled={
            busy ||
            (individual
              ? !canEditIndividual ||
                !individualCodes.length ||
                missingIndividualPermissions(individualCodes).length > 0
              : !selected.length || (needsClient && (!canViewClients || !clientId)))
          }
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
