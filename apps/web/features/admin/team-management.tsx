'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { missingIndividualPermissions, type PermissionCode } from '@livio/shared';
import {
  IndividualPermissionPicker,
  individualCodesFromRoles,
} from './individual-permission-picker';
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
  const accessAlertsReady = Boolean(
    accessAlerts.data && !accessAlerts.loading && !accessAlerts.error && alertTimes.length,
  );
  const rolesReady = Boolean(roles.data?.length && !roles.loading && !roles.error);
  const [delivery, setDelivery] = useState<'LINK' | 'EMAIL'>('LINK');
  const [invitationUrl, setInvitationUrl] = useState<string>();
  const [recoveryUrl, setRecoveryUrl] = useState<string>();
  const [inviteRoleId, setInviteRoleId] = useState('');
  const [personalizeInvite, setPersonalizeInvite] = useState(false);
  const [inviteCodes, setInviteCodes] = useState<PermissionCode[]>([]);
  const [inviteClientId, setInviteClientId] = useState('');
  const [editingUser, setEditingUser] = useState<AdminUser>();
  const editorTrigger = useRef<HTMLButtonElement>(null);
  const inviteRole = roles.data?.find(({ id }) => id === inviteRoleId);
  const portalInvite = inviteRole?.key === 'client';
  const canPersonalizeInvite =
    canManageRoles && Boolean(inviteRole && !['administrator', 'client'].includes(inviteRole.key));
  const inviteReady =
    rolesReady &&
    Boolean(inviteRoleId) &&
    (!personalizeInvite ||
      (canPersonalizeInvite &&
        inviteCodes.length > 0 &&
        missingIndividualPermissions(inviteCodes).length === 0));
  const accessTimeZone = accessAlerts.data?.timezone;
  const accessDate = (date?: string | null) => {
    if (!date) return 'Sem acesso registrado';
    try {
      return new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: accessTimeZone ?? 'UTC',
      }).format(new Date(date));
    } catch {
      return 'Data indisponível';
    }
  };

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
    if (!inviteReady) return;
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
          ...(personalizeInvite
            ? { roleIds: [], individualPermissions: inviteCodes }
            : { roleIds: [inviteRoleId] }),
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
      setPersonalizeInvite(false);
      setInviteCodes([]);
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
          {roles.loading && (
            <p className="form-wide" role="status">
              Carregando os perfis de acesso…
            </p>
          )}
          {roles.error && (
            <div className="notice notice-error form-wide" role="alert">
              Não foi possível carregar os perfis.{' '}
              <button type="button" className="secondary" onClick={roles.reload}>
                Tentar novamente
              </button>
            </div>
          )}
          {roles.data && !roles.data.length && !roles.loading && (
            <p className="form-wide" role="status">
              Ainda não há perfis disponíveis.{' '}
              {canManageRoles
                ? 'Atualize as permissões padrão ao final desta página antes de convidar alguém.'
                : 'Peça ao administrador para configurar os perfis.'}
            </p>
          )}
          <label>
            Perfil de acesso
            <select
              required
              value={inviteRoleId}
              onChange={(event) => {
                setInviteRoleId(event.target.value);
                setInviteClientId('');
                setPersonalizeInvite(false);
                setInviteCodes([]);
              }}
              disabled={busy || !rolesReady}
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
          {canPersonalizeInvite && (
            <label className="checkbox-label form-wide">
              <input
                type="checkbox"
                checked={personalizeInvite}
                disabled={busy}
                onChange={(event) => {
                  if (event.target.checked && inviteRole)
                    setInviteCodes(individualCodesFromRoles([inviteRole]));
                  setPersonalizeInvite(event.target.checked);
                }}
              />
              Personalizar permissões no convite
            </label>
          )}
          {personalizeInvite && canPersonalizeInvite && (
            <IndividualPermissionPicker
              value={inviteCodes}
              onChange={setInviteCodes}
              disabled={busy}
            />
          )}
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
              busy || !inviteReady || (portalInvite && (!canViewClients || !inviteClientId))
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
            <p>
              Os administradores ativos recebem um resumo com nomes e horários dos novos acessos.
              Escolha até cinco horários no fuso do escritório; sem novos acessos, não há resumo.
            </p>
          </div>
          {accessAlerts.error && (
            <div className="notice notice-error form-wide" role="alert">
              Não foi possível carregar os horários. Nenhuma alteração foi salva.{' '}
              <button type="button" className="secondary" onClick={accessAlerts.reload}>
                Tentar novamente
              </button>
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
              disabled={busy || !accessAlertsReady}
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
                  disabled={busy || !accessAlertsReady}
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
                    disabled={busy || !accessAlertsReady}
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
              disabled={busy || !accessAlertsReady || alertTimes.length >= 5}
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
            canPersonalize={canManageRoles}
            onCancel={closeEditor}
            onSaved={() => {
              closeEditor();
              setFeedback('Perfis de acesso atualizados.');
              users.reload();
            }}
          />
        )}
        {users.error ? (
          <div className="notice notice-error" role="alert">
            Não foi possível carregar a equipe.{' '}
            <button type="button" className="secondary" onClick={users.reload}>
              Tentar novamente
            </button>
          </div>
        ) : users.loading && !users.data?.length ? (
          <p className="surface" role="status">
            Carregando os usuários cadastrados…
          </p>
        ) : !users.data?.length ? (
          <div className="surface empty">
            <strong>Nenhum usuário cadastrado</strong>
            <span>
              {canManageUsers && canViewRoles
                ? 'Preencha o convite acima para adicionar um profissional ou cliente. Cada pessoa utiliza sua própria conta e possui permissões individuais.'
                : 'Os membros autorizados do escritório aparecerão aqui.'}
            </span>
          </div>
        ) : (
          <div
            className="surface table-wrap"
            role="region"
            aria-label="Usuários cadastrados"
            aria-busy={users.loading}
            tabIndex={0}
          >
            {users.loading && <p role="status">Atualizando a equipe…</p>}
            <table>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>E-mail</th>
                  <th>Perfil de acesso</th>
                  <th>Status</th>
                  <th>Último acesso ({accessTimeZone ?? 'UTC'})</th>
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
                      <span className="badge">
                        {user.status === 'ACTIVE'
                          ? 'Ativo'
                          : user.status === 'SUSPENDED'
                            ? 'Suspenso'
                            : user.status === 'INVITED'
                              ? 'Convidado'
                              : user.status}
                      </span>
                    </td>
                    <td>{accessDate(user.lastLoginAt)}</td>
                    {canManageUsers && (
                      <td>
                        <div className="inline-control">
                          {user.status === 'ACTIVE' &&
                            canViewRoles &&
                            Boolean(roles.data?.length) && (
                              <button
                                className="table-action"
                                disabled={busy}
                                aria-disabled={users.loading || undefined}
                                onClick={(event) => {
                                  if (users.loading) return;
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
                            aria-disabled={users.loading || undefined}
                            onClick={() => {
                              if (!users.loading) void setStatus(user);
                            }}
                          >
                            {user.status === 'ACTIVE' ? 'Suspender' : 'Reativar'}
                          </button>
                          {user.status === 'ACTIVE' && (
                            <button
                              className="table-action"
                              disabled={busy}
                              aria-disabled={users.loading || undefined}
                              onClick={() => {
                                if (!users.loading) void createRecoveryLink(user);
                              }}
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
        )}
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
