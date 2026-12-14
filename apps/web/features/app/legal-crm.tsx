'use client';

import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { canAccessFinance } from '@livio/shared/dist/finance-access';
import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ProductBrand } from '../../components/product-brand';
import { InstallAppButton } from '../../components/install-app-button';
import { PasswordField } from '../../components/password-field';
import {
  ApiError,
  api,
  consumeOrganizationChange,
  pinOrganization,
  reloadForOrganization,
  resetApiSession,
} from '../../lib/api';
import { PRODUCT_TITLE } from '../../lib/product-brand';
import { createSupabaseBrowserClient } from '../../lib/supabase/client';
import { Loading, Notice, Title } from '../shared/crm-ui';
import { NavIcon } from './nav-icons';
import type { OrganizationChoice } from './organization-picker';

const GlobalSearch = dynamic(() =>
  import('../search/global-search').then((module) => module.GlobalSearch),
);
const OrganizationPicker = dynamic(() =>
  import('./organization-picker').then((module) => module.OrganizationPicker),
);
const ProductTour = dynamic(() => import('./product-tour').then((module) => module.ProductTour));
const TeamManagement = dynamic(() =>
  import('../admin/team-management').then((module) => module.TeamManagement),
);
const ClientManagement = dynamic(() =>
  import('../clients/client-management').then((module) => module.ClientManagement),
);
const OperationalDashboard = dynamic(() =>
  import('../dashboard/operational-dashboard').then((module) => module.OperationalDashboard),
);
const FinanceOperations = dynamic(() =>
  import('../finance/finance-operations').then((module) => module.FinanceOperations),
);
const NotificationsCenter = dynamic(() =>
  import('../notifications/notifications-center').then((module) => module.NotificationsCenter),
);
const ReportsCenter = dynamic(() =>
  import('../reports/reports-center').then((module) => module.ReportsCenter),
);

const TasksModule = dynamic(() => import('../work/tasks').then((module) => module.Tasks));
const CalendarModule = dynamic(() => import('../work/calendar').then((module) => module.Calendar));
const DocumentsModule = dynamic(() =>
  import('../documents/documents').then((module) => module.Documents),
);
const ContractsModule = dynamic(() =>
  import('../finance/contracts').then((module) => module.Contracts),
);
const PipelinesModule = dynamic(() =>
  import('../matters/pipelines').then((module) => module.Pipelines),
);
const AuditModule = dynamic(() => import('../audit/audit-log').then((module) => module.AuditLog));
const ClientPortalModule = dynamic(() =>
  import('../portal/client-portal').then((module) => module.ClientPortal),
);
const MatterBoard = dynamic(() =>
  import('../matters/matter-board').then((module) => module.MatterBoard),
);

type Session = {
  user: {
    id: string;
    name?: string;
    email: string;
    clientId?: string;
    permissions?: string[];
    isAdministrator?: boolean;
  };
  organization: { id: string; name?: string; slug?: string };
  membershipId?: string;
};
type NavItem = readonly [id: string, name: string];
type NavGroup = { label: string; items: readonly NavItem[] };

const navPermissions: Readonly<Record<string, string>> = {
  dashboard: 'reports:view',
  portal: 'messages:view',
  clients: 'clients:view',
  matters: 'matters:view',
  legal: 'matters:view',
  collection: 'matters:view',
  documents: 'documents:view',
  tasks: 'tasks:view',
  calendar: 'calendar:view',
  notifications: 'notifications:view',
  contracts: 'contracts:view',
  finance: 'receivables:view',
  reports: 'reports:view',
  admin: 'users:view',
  pipelines: 'pipelines:view',
  audit: 'audit:view',
};

const navGroups: readonly NavGroup[] = [
  {
    label: 'Principal',
    items: [
      ['portal', 'Minha área'],
      ['dashboard', 'Visão geral'],
      ['clients', 'Clientes'],
    ],
  },
  {
    label: 'Contas e cobranças',
    items: [
      ['finance', 'Recebíveis'],
      ['collection', 'Cobrança'],
      ['contracts', 'Contratos'],
      ['reports', 'Relatórios'],
    ],
  },
  {
    label: 'Operação',
    items: [
      ['matters', 'Processos'],
      ['legal', 'CRM jurídico e comercial'],
      ['documents', 'Documentos'],
      ['tasks', 'Tarefas'],
      ['calendar', 'Agenda'],
      ['notifications', 'Notificações'],
    ],
  },
  {
    label: 'Administração',
    items: [
      ['admin', 'Usuários e permissões'],
      ['pipelines', 'Pipelines'],
      ['audit', 'Atividades'],
    ],
  },
] as const;

const nav: readonly NavItem[] = navGroups.flatMap((group) => [...group.items]);

function canAccessModule(session: Session, id: string) {
  if (id === 'finance') return canAccessFinance(session.user.permissions ?? []);
  return (
    session.user.permissions?.includes(navPermissions[id] ?? '') === true &&
    (id !== 'audit' || session.user.isAdministrator === true) &&
    (id !== 'portal' || Boolean(session.user.clientId))
  );
}

// Menu ordering is visual. A restricted process-only profile should start at
// the general process list, not at the empty collection-specific view.
function resolveNavigation(session: Session, active: string) {
  const selected = nav.find(([id]) => id === active && canAccessModule(session, id));
  if (selected) return selected;
  const first = nav.find(([id]) => canAccessModule(session, id));
  return first?.[0] === 'collection'
    ? (nav.find(([id]) => id === 'matters' && canAccessModule(session, id)) ?? first)
    : first;
}

function hasSeenTour(userId: string) {
  try {
    const raw = window.localStorage.getItem(`livio.tour.v1.${userId}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { seen?: boolean; completed?: boolean };
    return Boolean(parsed.seen || parsed.completed);
  } catch {
    return false;
  }
}

export function LegalCrm() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [organizations, setOrganizations] = useState<OrganizationChoice[]>([]);
  const [needsOrganization, setNeedsOrganization] = useState(false);
  const [active, setActive] = useState('dashboard');
  const [selectedClientId, setSelectedClientId] = useState<string>();
  const [selectedMatterId, setSelectedMatterId] = useState<string>();
  const [error, setError] = useState<ApiError>();
  const [menuOpen, setMenuOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourMode, setTourMode] = useState<'welcome' | 'guided'>('welcome');
  const lastLoggedModule = useRef<string | undefined>(undefined);
  const lastViewedClient = useRef<string | undefined>(undefined);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const tourButtonRef = useRef<HTMLButtonElement>(null);
  const loadSession = useCallback(async (signedIn = false): Promise<ApiError | undefined> => {
    setError(undefined);
    try {
      const resolved = await api<Session>('/auth/me');
      if (resolved.organization.id) pinOrganization(resolved.organization.id);
      const organizationChanged = consumeOrganizationChange(resolved.organization.id);
      setNeedsOrganization(false);
      setSession(resolved);
      if (signedIn || organizationChanged || resolved.membershipId) {
        void api('/auth/access', { method: 'POST' }).catch(() => undefined);
      }
      return undefined;
    } catch (e) {
      setSession(null);
      let failure = e;
      if (e instanceof ApiError && e.status === 401) {
        try {
          const { data } = await createSupabaseBrowserClient().auth.getSession();
          if (data.session) {
            const options = await loadOrganizations();
            if (options.length) {
              setOrganizations(options);
              setNeedsOrganization(true);
              return undefined;
            }
          }
        } catch (error) {
          failure = error;
        }
      }
      setNeedsOrganization(false);
      const sessionError =
        failure instanceof ApiError
          ? failure
          : new ApiError(0, 'Não foi possível validar o acesso. Tente novamente.');
      if (sessionError.status !== 401) setError(sessionError);
      return sessionError;
    }
  }, []);
  useEffect(() => {
    void loadSession();
  }, [loadSession]);
  const activeNavigation =
    session && !needsOrganization ? resolveNavigation(session, active) : undefined;
  useEffect(() => {
    document.title = activeNavigation ? activeNavigation[1] + ' | ' + PRODUCT_TITLE : PRODUCT_TITLE;
  }, [activeNavigation]);
  const currentOrganization = session?.organization.id;
  useEffect(() => {
    if (!currentOrganization) return;
    const controller = new AbortController();
    void loadOrganizations(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setOrganizations(items);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [currentOrganization]);
  useEffect(() => {
    if (!session) {
      lastLoggedModule.current = undefined;
      lastViewedClient.current = undefined;
      return;
    }
    const moduleId = resolveNavigation(session, active)?.[0];
    if (!moduleId) return;
    const viewKey = `${session.user.id}:${moduleId}`;
    if (lastLoggedModule.current === viewKey) return;
    lastLoggedModule.current = viewKey;
    void api('/audit-logs/module-views', {
      method: 'POST',
      body: JSON.stringify({ module: moduleId }),
    }).catch(() => undefined);
  }, [active, session]);
  useEffect(() => {
    if (!session || !selectedClientId || !session.user.permissions?.includes('clients:view')) {
      lastViewedClient.current = undefined;
      return;
    }
    const viewKey = `${session.user.id}:${selectedClientId}`;
    if (lastViewedClient.current === viewKey) return;
    lastViewedClient.current = viewKey;
    void api('/audit-logs/client-views', {
      method: 'POST',
      body: JSON.stringify({ clientId: selectedClientId }),
    }).catch(() => undefined);
  }, [selectedClientId, session]);
  useEffect(() => {
    if (!menuOpen) return;
    const previousBodyOverflow = document.body.style.overflow;
    document.querySelector<HTMLButtonElement>('#primary-navigation button')?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const closeOnDesktop = () => {
      if (window.matchMedia('(min-width: 901px)').matches) setMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', closeOnDesktop);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', closeOnDesktop);
      document.body.style.overflow = previousBodyOverflow;
    };
  }, [menuOpen]);
  useEffect(() => {
    if (!session?.user.id) {
      setTourOpen(false);
      return;
    }
    if (!hasSeenTour(session.user.id)) {
      setTourMode('welcome');
      setTourOpen(true);
    }
  }, [session?.user.id]);
  const openModule = useCallback((id: string) => {
    if (id !== 'matters') setSelectedMatterId(undefined);
    setActive(id);
  }, []);
  const closeTour = useCallback(() => {
    setTourOpen(false);
    if (tourMode === 'guided') tourButtonRef.current?.focus();
  }, [tourMode]);
  const logout = async () => {
    try {
      await resetApiSession();
    } finally {
      setNeedsOrganization(false);
      setOrganizations([]);
      setSelectedClientId(undefined);
      setTourOpen(false);
      openModule('dashboard');
      setMenuOpen(false);
      setSession(null);
    }
  };
  const chooseOrganization = (id: string) => {
    try {
      reloadForOrganization(id);
    } catch {
      setError(new ApiError(0, 'Não foi possível trocar de organização neste navegador.'));
    }
  };
  if (session === undefined)
    return (
      <main className="auth-screen">
        <Loading />
      </main>
    );
  if (needsOrganization)
    return (
      <OrganizationPicker
        organizations={organizations}
        onChoose={chooseOrganization}
        onLogout={() => void logout()}
        error={error}
      />
    );
  if (!session) return <Login onAuthenticated={() => loadSession(true)} />;
  const canOpen = (id: string) => canAccessModule(session, id);
  const visibleGroups = navGroups
    .map((group) => ({ ...group, items: group.items.filter(([id]) => canOpen(id)) }))
    .filter((group) => group.items.length);
  const visibleModules = visibleGroups.flatMap((group) => group.items.map(([id]) => id));
  const safeActive = activeNavigation?.[0] ?? 'notifications';
  return (
    <div className="crm-shell">
      <aside className={menuOpen ? 'sidebar sidebar-open' : 'sidebar'} id="primary-navigation">
        <ProductBrand inverse />
        <nav aria-label="Navegacao principal">
          {visibleGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <p>{group.label}</p>
              {group.items.map(([id, name]) => (
                <button
                  key={id}
                  className={safeActive === id ? 'nav-active' : ''}
                  aria-current={safeActive === id ? 'page' : undefined}
                  onClick={() => {
                    openModule(id);
                    setMenuOpen(false);
                  }}
                >
                  <span className="nav-icon" aria-hidden="true">
                    <NavIcon id={id} />
                  </span>
                  {name}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-install">
          <InstallAppButton className="sidebar-install__button" />
        </div>
        <div className="account">
          <b>{session.user.name ?? session.user.email}</b>
          <small>{session.organization.name ?? session.organization.slug}</small>
          {organizations.some(({ id }) => id !== session.organization.id) && (
            <select
              aria-label="Trocar organização"
              value={session.organization.id}
              onChange={(event) => chooseOrganization(event.target.value)}
            >
              {!organizations.some(({ id }) => id === session.organization.id) && (
                <option value={session.organization.id} disabled>
                  Trocar organização
                </option>
              )}
              {organizations.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )}
          <div className="account-actions">
            <button onClick={logout}>Sair</button>
            <button
              ref={tourButtonRef}
              type="button"
              className="account-tour-link"
              aria-expanded={tourOpen && tourMode === 'guided'}
              onClick={() => {
                setTourMode('guided');
                setTourOpen(true);
                setMenuOpen(false);
              }}
            >
              <NavIcon id="tour" />
              Rever tour
            </button>
          </div>
        </div>
      </aside>
      {menuOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Fechar navegação"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <main className="main">
        <header className="app-header">
          <button
            ref={menuButtonRef}
            className="menu-button"
            aria-label={menuOpen ? 'Fechar navegação' : 'Abrir navegação'}
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span aria-hidden="true">{menuOpen ? '×' : '☰'}</span> {menuOpen ? 'Fechar' : 'Menu'}
          </button>
          <div className="current-module">
            <small>Você está em</small>
            <strong>{activeNavigation?.[1] ?? 'Módulo'}</strong>
          </div>
          <GlobalSearch
            permissions={session.user.permissions ?? []}
            onOpen={(id, type) => {
              if (type === 'cliente') setSelectedClientId(id);
              else setSelectedMatterId(id);
              openModule(type === 'cliente' ? 'clients' : 'matters');
            }}
          />
          <div className="user-chip" title={session.user.email}>
            <span aria-hidden="true">
              {(session.user.name ?? session.user.email).slice(0, 1).toUpperCase()}
            </span>
            <small>{session.user.name ?? session.user.email}</small>
          </div>
        </header>
        <Notice
          error={error}
          onRetry={() => {
            setError(undefined);
            void loadSession();
          }}
        />
        {tourOpen && (
          <ProductTour
            userId={session.user.id}
            initialMode={tourMode}
            visibleModules={visibleModules}
            isAdministrator={session.user.isAdministrator ?? false}
            onOpenModule={openModule}
            onClose={closeTour}
          />
        )}
        <Content
          active={safeActive}
          setActive={openModule}
          permissions={session.user.permissions ?? []}
          isAdministrator={session.user.isAdministrator ?? false}
          userId={session.user.id}
          clientId={session.user.clientId}
          selectedClientId={selectedClientId}
          selectedMatterId={selectedMatterId}
          setSelectedMatterId={setSelectedMatterId}
          clearSelectedClient={() => setSelectedClientId(undefined)}
          openClient={(id) => {
            setSelectedClientId(id);
            openModule('clients');
          }}
        />
      </main>
    </div>
  );
}

async function loadOrganizations(signal?: AbortSignal) {
  const result = await api<{ items: OrganizationChoice[] }>('/auth/organizations', {}, signal);
  return result.items ?? [];
}

function Login({ onAuthenticated }: { onAuthenticated: () => Promise<ApiError | undefined> }) {
  const [mode, setMode] = useState<'login' | 'recovery'>('login');
  const [error, setError] = useState<ApiError>();
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('authError')) {
      setError(new ApiError(400, 'O link de acesso expirou ou já foi utilizado. Solicite outro.'));
    }
  }, []);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    const data = new FormData(event.currentTarget);
    try {
      if (mode === 'login') {
        const { error: authError } = await createSupabaseBrowserClient().auth.signInWithPassword({
          email: String(data.get('email')),
          password: String(data.get('password')),
        });
        if (isAuthRetryableFetchError(authError))
          throw new ApiError(
            503,
            'Serviço de autenticação indisponível. Tente novamente em instantes.',
          );
        if (authError) throw new ApiError(401, 'E-mail ou senha inválidos.');
        const sessionError = await onAuthenticated();
        if (sessionError) setError(sessionError);
      } else {
        const { error: authError } = await createSupabaseBrowserClient().auth.resetPasswordForEmail(
          String(data.get('email')),
          { redirectTo: `${window.location.origin}/auth/confirm?next=/reset-password` },
        );
        if (authError) throw new ApiError(400, 'Não foi possível solicitar a recuperação.');
        setSent(true);
      }
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e
          : new ApiError(
              503,
              'Não foi possível conectar ao serviço de autenticação. Tente novamente.',
            ),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="login-title">
        <ProductBrand />
        <header className="auth-heading">
          <h1 id="login-title">{mode === 'login' ? 'Entrar' : 'Recuperar acesso'}</h1>
          {mode === 'recovery' && !sent && <p>Informe o e-mail da sua conta.</p>}
        </header>
        {sent ? (
          <div className="notice notice-success" role="status">
            Solicitação recebida. Verifique seu e-mail ou peça um link ao administrador.
          </div>
        ) : (
          <form onSubmit={submit}>
            <label>
              E-mail
              <input required name="email" type="email" autoComplete="email" />
            </label>
            {mode === 'login' && (
              <PasswordField
                id="login-password"
                label="Senha"
                name="password"
                autoComplete="current-password"
              />
            )}
            <Notice error={error} />
            <button className="primary" disabled={busy}>
              {busy
                ? 'Aguarde...'
                : mode === 'login'
                  ? 'Entrar no sistema'
                  : 'Solicitar recuperação'}
            </button>
          </form>
        )}
        <div className="auth-actions">
          <button
            type="button"
            className="link-button"
            disabled={busy}
            onClick={() => {
              setMode(mode === 'login' ? 'recovery' : 'login');
              setSent(false);
              setError(undefined);
            }}
          >
            {mode === 'login' ? 'Esqueci minha senha' : 'Voltar para entrar'}
          </button>
          {mode === 'login' && <InstallAppButton className="link-button" />}
        </div>
      </section>
    </main>
  );
}

function Content({
  active,
  setActive,
  permissions,
  isAdministrator,
  userId,
  clientId,
  selectedClientId,
  selectedMatterId,
  setSelectedMatterId,
  clearSelectedClient,
  openClient,
}: {
  active: string;
  setActive: (value: string) => void;
  permissions: readonly string[];
  isAdministrator: boolean;
  userId: string;
  clientId?: string;
  selectedClientId?: string;
  selectedMatterId?: string;
  setSelectedMatterId: (id: string | undefined) => void;
  clearSelectedClient: () => void;
  openClient: (id: string) => void;
}) {
  if (active === 'portal' && clientId)
    return <ClientPortalModule clientId={clientId} permissions={permissions} />;
  if (active === 'dashboard')
    return <OperationalDashboard navigate={setActive} permissions={permissions} />;
  if (active === 'clients')
    return (
      <ClientManagement
        selectedClientId={selectedClientId}
        permissions={permissions}
        onSelectedClientChange={(id) => {
          if (id) openClient(id);
          else clearSelectedClient();
        }}
      />
    );
  if (active === 'matters' || ['legal', 'collection'].includes(active))
    return (
      <MatterBoard
        key={active}
        kind={
          active === 'legal'
            ? ['COMMERCIAL', 'LEGAL']
            : active === 'collection'
              ? 'COLLECTION'
              : undefined
        }
        permissions={permissions}
        clientRestricted={Boolean(clientId)}
        {...(active === 'matters' ? { selectedMatterId, onSelectMatter: setSelectedMatterId } : {})}
        title={
          active === 'legal'
            ? 'CRM jurídico e comercial'
            : active === 'collection'
              ? 'CRM de cobranca'
              : 'Processos'
        }
      />
    );
  if (active === 'tasks') return <TasksModule permissions={permissions} />;
  if (active === 'calendar') return <CalendarModule permissions={permissions} />;
  if (active === 'reports')
    return <ReportsCenter permissions={permissions} isAdministrator={isAdministrator} />;
  if (active === 'admin')
    return <TeamManagement permissions={permissions} isAdministrator={isAdministrator} />;
  if (active === 'notifications')
    return (
      <NotificationsCenter
        openClient={openClient}
        openModule={setActive}
        permissions={permissions}
        reconcileKey={userId}
      />
    );
  if (active === 'pipelines') return <PipelinesModule permissions={permissions} />;
  if (active === 'audit') return <AuditModule />;
  if (active === 'contracts') return <ContractsModule permissions={permissions} />;
  if (active === 'finance')
    return <FinanceOperations permissions={permissions} isAdministrator={isAdministrator} />;
  if (active === 'documents')
    return <DocumentsModule permissions={permissions} isAdministrator={isAdministrator} />;
  return <Unavailable title={nav.find(([id]) => id === active)?.[1] ?? 'Modulo'} />;
}

function Unavailable({ title }: { title: string }) {
  return (
    <section>
      <Title
        title={title}
        description="Este modulo depende de endpoints de consulta que ainda nao sao expostos pela API."
      />
      <div className="surface empty">
        <strong>Funcionalidade indisponivel no contrato atual</strong>
        <span>
          Nenhum dado foi inventado. Publique endpoints de listagem e consulta para habilitar esta
          tela.
        </span>
      </div>
    </section>
  );
}
