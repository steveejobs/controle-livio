'use client';

import {
  initialRolePermissions,
  permissionActions,
  permissionResources,
  systemRoleKeys,
  type PermissionAction,
  type PermissionResource,
} from '@livio/shared';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../../lib/api';

const areaNames: Record<PermissionResource, string> = {
  storage_recovery: 'Recuperação de arquivos',
  organization: 'Organização',
  users: 'Usuários',
  roles: 'Perfis de acesso',
  clients: 'Clientes',
  matters: 'Processos',
  pipelines: 'Fluxos de trabalho',
  contracts: 'Contratos',
  receivables: 'Recebíveis',
  payments: 'Pagamentos',
  receipts: 'Comprovantes',
  expenses: 'Despesas',
  documents: 'Documentos',
  notes: 'Notas',
  messages: 'Mensagens',
  tasks: 'Tarefas',
  calendar: 'Agenda',
  notifications: 'Notificações',
  audit: 'Atividades',
  reports: 'Relatórios',
};
const actionNames: Record<PermissionAction, string> = {
  view: 'Consultar',
  create: 'Criar',
  update: 'Alterar',
  delete: 'Excluir',
  export: 'Exportar',
  approve: 'Aprovar',
  manage: 'Gerenciar',
};
type RolePermission = { resource: PermissionResource; action: PermissionAction };

export function RoleCreation({ onCreated }: { onCreated: (name: string) => void }) {
  const [resource, setResource] = useState<PermissionResource>('clients');
  const [action, setAction] = useState<PermissionAction>('view');
  const [permissions, setPermissions] = useState<RolePermission[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const availableActions = permissionActions.filter((candidate) =>
    initialRolePermissions.administrator.includes(`${resource}:${candidate}`),
  );
  const selected = permissions.some(
    (permission) => permission.resource === resource && permission.action === action,
  );

  async function createRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    const target = event.currentTarget;
    const fields = new FormData(target);
    const key = String(fields.get('key')).trim();
    if (systemRoleKeys.some((systemKey) => systemKey === key)) {
      setError('Escolha um identificador diferente dos perfis padrão.');
      return;
    }
    setBusy(true);
    try {
      const role = await api<{ name: string }>('/admin/roles', {
        method: 'POST',
        body: JSON.stringify({
          key,
          name: fields.get('name'),
          description: fields.get('description'),
          permissions,
        }),
      });
      target.reset();
      setPermissions([]);
      onCreated(role.name);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Não foi possível criar o perfil.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="surface">
      <summary>Criar perfil personalizado</summary>
      <form className="form-grid" onSubmit={(event) => void createRole(event)}>
        <label>
          Nome do perfil
          <input name="name" required minLength={2} maxLength={120} disabled={busy} />
        </label>
        <label>
          Identificador do perfil
          <input
            name="key"
            required
            pattern={'[a-z][a-z0-9_\\-]{1,79}'}
            maxLength={80}
            disabled={busy}
          />
          <small>Use letras minúsculas, números, hífen ou sublinhado. Comece por uma letra.</small>
        </label>
        <label>
          Descrição do perfil
          <input name="description" maxLength={500} disabled={busy} />
        </label>
        <fieldset className="service-selection form-wide">
          <legend>Permissões do perfil</legend>
          <label>
            Área
            <select
              value={resource}
              disabled={busy}
              onChange={(event) => {
                setResource(event.target.value as PermissionResource);
                setAction('view');
              }}
            >
              {permissionResources.map((entry) => (
                <option key={entry} value={entry}>
                  {areaNames[entry]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Ação
            <select
              value={action}
              disabled={busy}
              onChange={(event) => setAction(event.target.value as PermissionAction)}
            >
              {availableActions.map((entry) => (
                <option key={entry} value={entry}>
                  {actionNames[entry]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="secondary"
            disabled={busy || selected}
            onClick={() => setPermissions((current) => [...current, { resource, action }])}
          >
            Adicionar permissão
          </button>
          {permissions.length > 0 && (
            <ul>
              {permissions.map((permission) => {
                const label = `${areaNames[permission.resource]} · ${actionNames[permission.action]}`;
                return (
                  <li key={`${permission.resource}:${permission.action}`}>
                    <span>{label}</span>{' '}
                    <button
                      type="button"
                      className="table-action"
                      aria-label={`Remover permissão ${label}`}
                      disabled={busy}
                      onClick={() =>
                        setPermissions((current) => current.filter((item) => item !== permission))
                      }
                    >
                      Remover
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </fieldset>
        {error && (
          <p className="notice notice-error form-wide" role="alert">
            {error}
          </p>
        )}
        <button className="primary form-wide" disabled={busy}>
          {busy ? 'Salvando perfil…' : 'Salvar perfil'}
        </button>
      </form>
    </details>
  );
}
