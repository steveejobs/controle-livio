'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Notice } from '../shared/crm-ui';
import { ListExamplePreview, type GuidePoint, type PreviewItem } from '../shared/empty-preview';
import { formatDate } from '../shared/format';
import { useApiData } from '../shared/use-api-data';
import { PushNotificationSettings } from './push-notification-settings';

const NOTIFICATION_GUIDE: readonly GuidePoint[] = [
  {
    label: 'Para que serve',
    text: 'Centralizar alertas automáticos do escritório para ninguém esquecer parcelas, prazos ou audiências.',
  },
  {
    label: 'Como funciona',
    text: 'O sistema verifica pendências periodicamente e destaca novos avisos aqui; clique em um card para abrir o item.',
  },
  {
    label: 'Alertas no aparelho',
    text: 'Use o bloco acima para ativar notificações push no navegador ou celular e receber avisos mesmo fora da tela.',
  },
];

const NOTIFICATION_EXAMPLES: readonly PreviewItem[] = [
  {
    eyebrow: 'Financeiro · Vencimento',
    title: 'Parcela vencida · Exemplo · Carlos Mendes (HON-2026-004)',
    meta: 'Parcela 2/6 de R$ 900,00 venceu ontem · Clique abre a ficha financeira',
    badge: 'Vencido',
  },
  {
    eyebrow: 'Agenda e Tarefas',
    title: 'Audiência de conciliação amanhã às 10h30',
    meta: 'Processo PROC-2026-003 · Lembrete automático antes do compromisso',
    badge: 'Prazo próximo',
  },
  {
    eyebrow: 'Segurança · Exclusivo do Admin',
    title: 'Resumo de acessos da equipe · 18:00',
    meta: '3 entradas registradas hoje · Horários configuráveis em Usuários e permissões',
    badge: 'Resumo',
  },
];

type Notification = {
  id: string;
  title: string;
  body: string;
  status: string;
  link?: string;
  createdAt: string;
  metadata?: { kind?: string };
};
type NotificationPage = { items: Notification[]; unread: number };
const RECONCILE_INTERVAL_MS = 5 * 60_000;
const recentReconciliations = new Map<
  string,
  { completedAt: number; pending?: Promise<boolean> }
>();

function reconcileAlerts(key: string, force: boolean): Promise<boolean> {
  const current = recentReconciliations.get(key);
  if (current?.pending) return current.pending;
  if (!force && current && Date.now() - current.completedAt < RECONCILE_INTERVAL_MS) {
    return Promise.resolve(false);
  }
  const pending = api('/notifications/reconcile', { method: 'POST' }).then(
    () => {
      recentReconciliations.delete(key);
      recentReconciliations.set(key, { completedAt: Date.now() });
      if (recentReconciliations.size > 20) {
        const oldest = recentReconciliations.keys().next().value;
        if (oldest) recentReconciliations.delete(oldest);
      }
      return true;
    },
    (error: unknown) => {
      recentReconciliations.delete(key);
      throw error;
    },
  );
  recentReconciliations.set(key, { completedAt: current?.completedAt ?? 0, pending });
  return pending;
}

export function NotificationsCenter({
  openClient,
  openModule,
  permissions,
  reconcileKey,
}: {
  openClient: (id: string) => void;
  openModule: (module: string) => void;
  permissions: readonly string[];
  reconcileKey: string;
}) {
  const { data, error, reload } = useApiData<NotificationPage>('/notifications');
  const [reconciling, setReconciling] = useState(false);
  const [reconcileError, setReconcileError] = useState<string>();
  const canUpdate = permissions.includes('notifications:update');
  const canOpenClients = permissions.includes('clients:view');
  const refreshAlerts = useCallback(
    async (force: boolean) => {
      setReconciling(true);
      setReconcileError(undefined);
      try {
        if (await reconcileAlerts(reconcileKey, force)) reload();
      } catch (caught) {
        setReconcileError(
          caught instanceof Error ? caught.message : 'Não foi possível atualizar os alertas.',
        );
      } finally {
        setReconciling(false);
      }
    },
    [reconcileKey, reload],
  );
  useEffect(() => {
    if (!canUpdate) return;
    void refreshAlerts(false);
  }, [canUpdate, refreshAlerts]);
  const read = async (item: Notification) => {
    if (item.status !== 'READ' && canUpdate)
      await api(`/notifications/${item.id}/read`, { method: 'PATCH' });
    reload();
    if (canOpenClients && item.link?.startsWith('client:'))
      openClient(item.link.slice('client:'.length));
    else if (item.link?.startsWith('client:')) openModule('portal');
    if (permissions.includes('tasks:view') && item.link?.startsWith('task:')) openModule('tasks');
    if (
      permissions.includes('payments:view') &&
      (item.link === 'finance:payment-approvals' || item.link === 'finance:payments')
    )
      openModule('finance');
    if (permissions.includes('users:view') && item.link === 'admin:access-alerts')
      openModule('admin');
    if (permissions.includes('calendar:view') && item.link?.startsWith('calendar:event:'))
      openModule('calendar');
  };
  return (
    <section>
      <header className="page-title">
        <div>
          <p>Acompanhamento</p>
          <h1>Notificações</h1>
          <span>Vencimentos, tarefas e horários de audiências em um só lugar.</span>
        </div>
        {canUpdate && (
          <button
            className="secondary"
            disabled={reconciling}
            onClick={() => void refreshAlerts(true)}
          >
            {reconciling ? 'Atualizando…' : 'Atualizar alertas'}
          </button>
        )}
      </header>
      <Notice error={error} onRetry={reload} />
      {reconcileError && (
        <div role="alert" className="notice notice-error">
          {reconcileError}
        </div>
      )}
      {canUpdate && <PushNotificationSettings />}
      {!data && !error && <p role="status">Carregando notificações…</p>}
      {data && !error && (
        <>
          <div className="notification-summary" data-reveal>
            <strong>{data.unread}</strong>
            <span>alertas não lidos</span>
          </div>
          <div className="notification-list">
            {data.items.map((item, index) => (
              <button
                data-reveal
                data-reveal-order={String(Math.min(index + 1, 4))}
                className={
                  item.status === 'READ'
                    ? 'surface notification-card is-read'
                    : 'surface notification-card'
                }
                key={item.id}
                onClick={() => void read(item)}
              >
                <span
                  className={item.metadata?.kind === 'OVERDUE' ? 'alert-dot overdue' : 'alert-dot'}
                  aria-hidden="true"
                />
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.body}</small>
                  <time>{formatDate(item.createdAt)}</time>
                </span>
              </button>
            ))}
          </div>
          {!data.items.length && (
            <>
              <div className="empty">
                <strong>Nenhum alerta pendente</strong>
                <span>Novos avisos de vencimentos, tarefas e audiências aparecerão aqui.</span>
              </div>
              <ListExamplePreview
                headline="Como funcionam as Notificações"
                caption="O sistema vigia vencimentos, prazos, audiências e acessos da equipe para avisar você antes de virar urgência."
                guide={NOTIFICATION_GUIDE}
                items={NOTIFICATION_EXAMPLES}
              />
            </>
          )}
        </>
      )}
    </section>
  );
}
