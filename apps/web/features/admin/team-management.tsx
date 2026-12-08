'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, api } from '../../lib/api';
import { useApiData } from '../shared/use-api-data';
import { PortalClientField } from './portal-client-field';
import { RoleCreation } from './role-creation';
import { StorageRecoveryPanel } from './storage-recovery-panel';
import { UserRoleEditor, type AdminRole, type AdminUser } from './user-role-editor';

export function TeamManagement({
  permissions,
  isAdministrator,
}: {
  permissions: readonly string[];
  isAdministrator: boolean;
}) {
  const users = useApiData<AdminUser[]>('/admin/users');
  const canManageUsers = isAdministrator && permissions.includes('users:manage');
  const canViewRoles = permissions.includes('roles:view');
  const canViewClients = permissions.includes('clients:view');
  const canManageRoles = isAdministrator && permissions.includes('roles:manage');
  const roles = useApiData<AdminRole[]>(canViewRoles ? '/admin/roles' : undefined);
  const accessAlerts = useApiData<{ enabled: boolean; times: string[]; timezone: string }>(
    isAdministrator ? '/admin/access-alerts' : undefined,
  );
  const [feedback, setFeedback] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [alertTimes, setAlertTimes] = useState<string[]>([]);
  const accessAlertsReady = Boolean(accessAlerts.data && alertTimes.length);
  const [delivery, setDelivery] = useState<'LINK' | 'EMAIL'>('LINK');
  const [invitationUrl, setInvitationUrl] = useState<string>();
  const [recoveryUrl, setRecoveryUrl] = useState<string>();
  const [inviteRoleId, setInviteRoleId] = useState('');
  const [inviteClientId, setInviteClientId] = useState('');
  const [editingUser, setEditingUser] = useState<AdminUser>();
  const editorTrigger = useRef<HTMLButtonElement>(null);
  const portalInvite = roles.data?.some(({ id, key }) => id === inviteRoleId && key === 'client');

  const closeEditor = () => {
    setEditingUser(undefined);
    editorTrigger.current?.focus();
  };

  useEffect(() => {
    if (!accessAlerts.data) return;
    setAlertsEnabled(accessAlerts.data.enabled);
    setAlertTimes(accessAlerts.data.times.length ? accessAlerts.data.times : ['09:00']);
  }, [accessAlerts.data]);

  const setStatus = async (user: AdminUser) => {
    setBusy(true);
    setFeedback(undefined);
    try {
      await api(`/admin/users/${user.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }),
      });
      setFeedback(user.status === 'ACTIVE' ? 'Usuário suspenso.' : 'Usuário reativado.');
      users.reload();
    } catch (caught) {
      setFeedback(`Erro: ${caught instanceof ApiError ? caught.message : 'status não alterado'}`);
    } finally {
      setBusy(false);
    }
  };

  const createRecoveryLink = async (user: AdminUser) => {
    setBusy(true);
    setFeedback(undefined);
    setRecoveryUrl(undefined);
    try {
      const result = await api<{ recoveryUrl: string }>(`/admin/users/${user.id}/recovery-link`, {
        method: 'POST',
      });
      setInvitationUrl(undefined);
      setRecoveryUrl(result.recoveryUrl);
      setFeedback(`Link de redefinição gerado para ${user.fullName ?? user.email}.`);
    } catch (caught) {
      setFeedback(`Erro: ${caught instanceof ApiError ? caught.message : 'link não gerado'}`);
    } finally {
      setBusy(false);
    }
  };

  const reconcile = async () => {
    setBusy(true);
    setFeedback(undefined);
    try {
      await api('/admin/system-roles/reconcile', { method: 'POST' });
      setFeedback('Permissões padrão atualizadas.');
      roles.reload();
    } catch (caught) {
      setFeedback(
        `Erro: ${caught instanceof ApiError ? caught.message : 'permissões não atualizadas'}`,
      );
    } finally {
      setBusy(false);
    }
  };

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setFeedback(undefined);
    const target = event.currentTarget;
    const form = new FormData(target);
    try {
      const result = await api<{ invitationUrl?: string }>('/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          email: form.get('email'),
          fullName: form.get('fullName'),
          roleIds: [inviteRoleId],
          ...(portalInvite ? { clientId: inviteClientId } : {}),
          delivery,
        }),
      });
      setInvitationUrl(result.invitationUrl);
      setRecoveryUrl(undefined);
      setFeedback(
        result.invitationUrl
          ? 'Acesso criado. Compartilhe o link com a pessoa convidada para ela definir a senha.'
          : 'Convite enviado. A pessoa convidada poderá definir a senha e entrar pelo login normal.',
      );
      target.reset();
      setInviteRoleId('');
      setInviteClientId('');
      users.reload();
    } catch (caught) {
      setFeedback(
        `Erro: ${caught instanceof ApiError ? caught.message : 'não foi possível enviar o convite'}`,
      );
    } finally {
      setBusy(false);
    }
  };

  const saveAccessAlerts = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accessAlertsReady) return;
    setBusy(true);
    setFeedback(undefined);
    try {
      await api('/admin/access-alerts', {
        method: 'PATCH',
        body: JSON.stringify({ enabled: alertsEnabled, times: alertTimes }),
      });
      setFeedback('Horários dos alertas de acesso salvos.');
      accessAlerts.reload();
    } catch (caught) {
      setFeedback(
        `Erro: ${caught instanceof ApiError ? caught.message : 'alertas não atualizados'}`,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <header className="page-title">
        <div>
          <p>Administração</p>
          <h1>Equipe</h1>
          <span>Convide profissionais ou clientes e defina seus perfis de acesso.</span>
        </div>
      </header>
      {feedback && (
        <div
          role="status"
          className={feedback.startsWith('Erro:') ? 'notice notice-error' : 'notice notice-success'}
        >
          {feedback}
        </div>
      )}
      {canManageUsers && canViewRoles && (
        <form className="surface form-grid" data-reveal onSubmit={create}>
          <label>
            Nome completo
            <input required name="fullName" minLength={2} />
          </label>
          <label>
            E-mail
            <input required name="email" type="email" />
          </label>
          <label>
            Perfil de acesso
            <select
              required
              value={inviteRoleId}
              onChange={(event) => {
                setInviteRoleId(event.target.value);
                setInviteClientId('');
              }}
              disabled={busy}
            >
              <option value="" disabled>
                Selecione
              </option>
              {roles.data?.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </label>
          {portalInvite && (
            <PortalClientField
              clientId={inviteClientId}
              onSelect={setInviteClientId}
              canViewClients={canViewClients}
              disabled={busy}
            />
          )}
          <label>
            Como entregar o convite
            <select
              value={delivery}
              onChange={(event) => setDelivery(event.target.value as 'LINK' | 'EMAIL')}
            >
              <option value="LINK">Gerar link para compartilhar</option>
              <option value="EMAIL">Enviar por e-mail</option>
            </select>
            <small>
              {delivery === 'LINK'
                ? 'A pessoa convidada abre o link e escolhe a própria senha.'
                : 'O envio exige um provedor de e-mail configurado.'}
            </small>
          </label>
          <button
            className="primary form-wide"
            disabled={
              busy || !inviteRoleId || (portalInvite && (!canViewClients || !inviteClientId))
            }
          >
            {busy
              ? 'Criando acesso…'
              : delivery === 'LINK'
                ? 'Cadastrar e gerar convite'
                : 'Cadastrar e enviar convite'}
          </button>
        </form>
      )}
      {invitationUrl && canManageUsers && (
        <section className="surface form-grid" aria-label="Convite de acesso">
          <div className="form-wide">
            <label htmlFor="team-invitation-url">Link de convite</label>
            <input
              id="team-invitation-url"
              readOnly
              value={invitationUrl}
              onFocus={(event) => event.currentTarget.select()}
            />
            <small>
              Compartilhe somente com a pessoa convidada. O link permite definir a senha.
            </small>
          </div>
          <div className="form-actions form-wide">
            <button
              type="button"
              className="primary"
              onClick={() => {
                if (!navigator.clipboard?.writeText) {
                  setFeedback('Selecione o link acima para copiá-lo.');
                  return;
                }
                void navigator.clipboard.writeText(invitationUrl).then(
                  () => setFeedback('Link de convite copiado.'),
                  () => setFeedback('Selecione o link acima para copiá-lo.'),
                );
              }}
            >
              Copiar link
            </button>
            <button type="button" className="secondary" onClick={() => setInvitationUrl(undefined)}>
              Ocultar link
            </button>
          </div>
        </section>
      )}
      {recoveryUrl && canManageUsers && (
        <section className="surface form-grid" aria-label="Redefinição de senha do profissional">
          <div className="form-wide">
            <label htmlFor="team-recovery-url">Link de redefinição de senha</label>
            <input
              id="team-recovery-url"
              readOnly
              value={recoveryUrl}
              onFocus={(event) => event.currentTarget.select()}
            />
            <small>
              Compartilhe somente com o profissional. O link permite definir uma nova senha.
            </small>
          </div>
          <div className="form-actions form-wide">
            <button
              type="button"
              className="primary"
              onClick={() => {
                if (!navigator.clipboard?.writeText) {
                  setFeedback('Selecione o link acima para copiá-lo.');
                  return;
                }
                void navigator.clipboard.writeText(recoveryUrl).then(
                  () => setFeedback('Link de redefinição copiado.'),
                  () => setFeedback('Selecione o link acima para copiá-lo.'),
                );
              }}
            >
              Copiar link
            </button>
            <button type="button" className="secondary" onClick={() => setRecoveryUrl(undefined)}>
              Ocultar link
            </button>
          </div>
        </section>
      )}
      {isAdministrator && (
        <form
          className="surface form-grid"
          aria-label="Resumo de acessos"
          data-reveal
          onSubmit={saveAccessAlerts}
        >
          <div className="form-wide">
            <p className="eyebrow">Segurança da equipe</p>
            <h2>Resumo de acessos</h2>
            <p>Registra cada entrada e reúne os acessos em notificações nos horários escolhidos.</p>
          </div>
          {accessAlerts.error && (
            <div className="notice notice-error form-wide" role="alert">
              {accessAlerts.error.message}
            </div>
          )}
          {!accessAlertsReady && !accessAlerts.error && (
            <p className="form-wide" role="status">
              Carregando os horários de resumo…
            </p>
          )}
          <label className="form-wide checkbox-label">
            <input
              type="checkbox"
              checked={alertsEnabled}
              disabled={!accessAlertsReady}
              onChange={(event) => setAlertsEnabled(event.target.checked)}
            />
            Receber resumo automático de acessos
          </label>
          {alertTimes.map((time, index) => (
            <label key={index}>
              Horário {index + 1}
              <span className="inline-control">
                <input
                  type="time"
                  step={300}
                  required={alertsEnabled}
                  value={time}
                  onChange={(event) =>
                    setAlertTimes((current) =>
                      current.map((value, currentIndex) =>
                        currentIndex === index ? event.target.value : value,
                      ),
                    )
                  }
                />
                {alertTimes.length > 1 && (
                  <button
                    type="button"
                    className="table-action"
                    aria-label={`Remover horário ${index + 1}`}
                    onClick={() =>
                      setAlertTimes((current) => current.filter((_, i) => i !== index))
                    }
                  >
                    Remover
                  </button>
                )}
              </span>
            </label>
          ))}
          <div className="form-wide inline-control">
            <button
              type="button"
              className="secondary"
              disabled={!accessAlertsReady || alertTimes.length >= 5}
              onClick={() =>
                setAlertTimes((current) => {
                  const available = ['09:00', '12:00', '15:00', '18:00', '20:00'].find(
                    (time) => !current.includes(time),
                  );
                  return available ? [...current, available] : current;
                })
              }
            >
              Adicionar horário
            </button>
            {accessAlerts.data && <span>Fuso horário: {accessAlerts.data.timezone}</span>}
          </div>
          <button className="primary form-wide" disabled={busy || !accessAlertsReady}>
            {busy ? 'Salvando…' : 'Salvar horários'}
          </button>
        </form>
      )}
      {(users.error || roles.error) && (
        <div className="notice notice-error" role="alert">
          {users.error?.message || roles.error?.message}
        </div>
      )}
      <section className="section-block" data-reveal>
        <div className="section-heading">
          <div>
            <p className="eyebrow">Equipe</p>
            <h2>Usuários cadastrados</h2>
          </div>
        </div>
        {editingUser && canManageUsers && canViewRoles && roles.data && (
          <UserRoleEditor
            key={editingUser.id}
            user={editingUser}
            roles={roles.data}
            canViewClients={canViewClients}
            onCancel={closeEditor}
            onSaved={() => {
              closeEditor();
              setFeedback('Perfis de acesso atualizados.');
              users.reload();
            }}
          />
        )}
        <div
          className="surface table-wrap"
          role="region"
          aria-label="Usuários cadastrados"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Perfil de acesso</th>
                <th>Status</th>
                {canManageUsers && <th>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {users.data?.map((user) => (
                <tr key={user.id}>
                  <td>{user.fullName ?? user.name ?? '—'}</td>
                  <td>{user.email}</td>
                  <td>{user.roles?.map(({ role }) => role.name).join(', ') || '—'}</td>
                  <td>
                    <span className="badge">{user.status}</span>
                  </td>
                  {canManageUsers && (
                    <td>
                      <div className="inline-control">
                        {user.status === 'ACTIVE' &&
                          canViewRoles &&
                          Boolean(roles.data?.length) && (
                            <button
                              className="table-action"
                              disabled={busy}
                              onClick={(event) => {
                                editorTrigger.current = event.currentTarget;
                                setEditingUser(user);
                              }}
                            >
                              Alterar perfis
                            </button>
                          )}
                        <button
                          className="table-action"
                          disabled={busy}
                          onClick={() => void setStatus(user)}
                        >
                          {user.status === 'ACTIVE' ? 'Suspender' : 'Reativar'}
                        </button>
                        {user.status === 'ACTIVE' && (
                          <button
                            className="table-action"
                            disabled={busy}
                            onClick={() => void createRecoveryLink(user)}
                          >
                            Redefinir senha
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {canManageRoles && (
        <>
          <RoleCreation
            onCreated={(name) => {
              setFeedback(`Perfil ${name} criado.`);
              roles.reload();
            }}
          />
          <button className="secondary" disabled={busy} onClick={() => void reconcile()}>
            Atualizar permissões padrão
          </button>
        </>
      )}
      {isAdministrator && permissions.includes('storage_recovery:view') && (
        <StorageRecoveryPanel canManage={permissions.includes('storage_recovery:manage')} />
      )}
    </section>
  );
}
