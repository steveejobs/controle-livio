'use client';

import { useState, type CSSProperties } from 'react';
import { formatMoney } from '../shared/format';
import { useApiData } from '../shared/use-api-data';

type DashboardPeriod = '3m' | '6m' | '12m' | 'all';

type Summary = {
  activeClients: number;
  activeMatters: number;
  overdueReceivables: number;
  openTasks: number;
  period?: DashboardPeriod;
  bucket?: 'month' | 'year';
  monthlyReceivables: Array<{
    month: string;
    currency?: string;
    dueAmount: string;
    receivedAmount: string;
    outstandingAmount: string;
    installments: number;
  }>;
};

function scaledAmount(value: string): bigint {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(4, '0'));
}

function decimalAmount(value: bigint): string {
  const digits = String(value < 0n ? -value : value).padStart(5, '0');
  return `${value < 0n ? '-' : ''}${digits.slice(0, -4)}.${digits.slice(-4)}`;
}

const workspaceLinks = [
  {
    target: 'finance',
    permission: 'receivables:view',
    title: 'Recebíveis',
    detail: 'Contas, parcelas e pagamentos',
  },
  {
    target: 'collection',
    permission: 'matters:view',
    title: 'Cobrança',
    detail: 'Negociações e próximas ações',
  },
  {
    target: 'clients',
    permission: 'clients:view',
    title: 'Clientes',
    detail: 'Cadastros e contatos',
  },
  {
    target: 'reports',
    permission: 'reports:view',
    title: 'Relatórios',
    detail: 'Caixa, vencimentos e inadimplência',
  },
  {
    target: 'matters',
    permission: 'matters:view',
    title: 'Processos',
    detail: 'Andamento jurídico',
  },
  { target: 'tasks', permission: 'tasks:view', title: 'Tarefas', detail: 'Trabalho em aberto' },
] as const;

export function OperationalDashboard({
  navigate,
  permissions,
}: {
  navigate: (module: string) => void;
  permissions: readonly string[];
}) {
  const [period, setPeriod] = useState<DashboardPeriod>('6m');
  const [selectedCurrency, setSelectedCurrency] = useState('BRL');
  const { data, error, reload } = useApiData<Summary>(`/dashboard/summary?period=${period}`);
  const periodData =
    data?.period === period || (period === '6m' && !data?.period) ? data : undefined;
  const buckets = periodData?.monthlyReceivables ?? [];
  const currencies = [...new Set(buckets.map((item) => item.currency ?? 'BRL'))];
  const currency = currencies.includes(selectedCurrency)
    ? selectedCurrency
    : (currencies[0] ?? 'BRL');
  const series = buckets.filter((item) => (item.currency ?? 'BRL') === currency);
  const maximum =
    series.reduce((value, item) => {
      const current = scaledAmount(item.dueAmount);
      return current > value ? current : value;
    }, 0n) || 1n;
  const barHeight = (value: string, minimum: number) => {
    const amount = scaledAmount(value);
    const percentage = Number((amount * 100n) / maximum);
    return `${Math.max(amount > 0n ? minimum : 0, percentage)}%`;
  };
  const monthLabel = (value: string) =>
    new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(
      new Date(`${value}T12:00:00Z`),
    );
  const bucketLabel = (value: string) =>
    periodData?.bucket === 'year' ? value.slice(0, 4) : monthLabel(value);
  const periodDescription = {
    '3m': 'nos próximos três meses',
    '6m': 'nos próximos seis meses',
    '12m': 'nos próximos doze meses',
    all: 'no período cadastrado',
  }[period];
  const hasReceivables = series.some((item) => item.installments > 0);
  const totals = series.reduce(
    (result, item) => ({
      due: result.due + scaledAmount(item.dueAmount),
      received: result.received + scaledAmount(item.receivedAmount),
      outstanding: result.outstanding + scaledAmount(item.outstandingAmount),
    }),
    { due: 0n, received: 0n, outstanding: 0n },
  );
  const availableLinks = workspaceLinks.filter((link) => permissions.includes(link.permission));
  const allowedTargets = new Set([
    ...(permissions.includes('clients:view') ? ['clients'] : []),
    ...(permissions.includes('matters:view') ? ['matters'] : []),
    ...(permissions.includes('receivables:view') ? ['finance'] : []),
    ...(permissions.includes('tasks:view') ? ['tasks'] : []),
  ]);
  const cards = data
    ? (
        [
          ['Títulos vencidos', data.overdueReceivables, 'finance'],
          ['Clientes ativos', data.activeClients, 'clients'],
          ['Processos ativos', data.activeMatters, 'matters'],
          ['Tarefas abertas', data.openTasks, 'tasks'],
        ] as const
      ).filter(([, , target]) => allowedTargets.has(target))
    : [];
  return (
    <section>
      <header className="page-title">
        <div>
          <h1>Visão geral</h1>
          <span>Acompanhe contas, recebimentos e a operação da equipe em um só lugar.</span>
        </div>
        {permissions.includes('notifications:view') && (
          <button className="secondary" onClick={() => navigate('notifications')}>
            Ver notificações
          </button>
        )}
      </header>
      {error && (
        <div className="notice notice-error" role="alert">
          {error.message}
          <button onClick={reload}>Tentar novamente</button>
        </div>
      )}
      {!data && error ? null : !data ? (
        <div className="loading" aria-label="Carregando">
          <i />
          <i />
          <i />
        </div>
      ) : (
        <>
          <div className="metric-grid dashboard-metrics">
            {cards.map(([label, value, target], index) => (
              <button
                data-reveal
                data-reveal-order={String(index + 1)}
                className="metric"
                key={label}
                onClick={() => navigate(target)}
              >
                <span>{label}</span>
                <strong>{value}</strong>
                <small>Ver registros</small>
              </button>
            ))}
          </div>
          <div className="dashboard-main-grid">
            <section className="surface monthly-report" data-reveal>
              <div className="section-heading">
                <div>
                  <p className="eyebrow">
                    {period === 'all' ? 'Histórico e projeções' : 'Fluxo de recebíveis'}
                  </p>
                  <h2>Contas a receber</h2>
                </div>
                <div className="dashboard-report-actions">
                  <label className="dashboard-period-filter">
                    <span>Período</span>
                    <select
                      value={period}
                      onChange={(event) => setPeriod(event.target.value as DashboardPeriod)}
                      aria-label="Período das contas a receber"
                    >
                      <option value="3m">Próximos 3 meses</option>
                      <option value="6m">Próximos 6 meses</option>
                      <option value="12m">Próximos 12 meses</option>
                      <option value="all">Todo o período</option>
                    </select>
                  </label>
                  {currencies.length > 1 && (
                    <label className="dashboard-period-filter">
                      <span>Moeda</span>
                      <select
                        value={currency}
                        onChange={(event) => setSelectedCurrency(event.target.value)}
                        aria-label="Moeda das contas a receber"
                      >
                        {currencies.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {permissions.includes('reports:view') && (
                    <button className="table-action" onClick={() => navigate('reports')}>
                      Abrir relatório
                    </button>
                  )}
                </div>
              </div>
              {!periodData && !error ? (
                <p className="dashboard-period-loading" role="status">
                  Atualizando contas a receber…
                </p>
              ) : periodData && !hasReceivables ? (
                <div className="dashboard-empty-chart">
                  <div className="dashboard-empty-copy">
                    <strong>Nenhuma parcela {periodDescription}.</strong>
                    <span>
                      Os indicadores acima e esta linha do tempo são preenchidos automaticamente
                      conforme você cadastra clientes, processos, tarefas e parcelas em Recebíveis
                      ou Contratos.
                    </span>
                    {allowedTargets.has('finance') && (
                      <button
                        className="secondary compact-action"
                        onClick={() => navigate('finance')}
                      >
                        Ir para recebíveis
                      </button>
                    )}
                  </div>
                  <div
                    className="dashboard-empty-timeline"
                    role="region"
                    aria-label="Linha do tempo sem parcelas cadastradas"
                    tabIndex={0}
                  >
                    {series.map((item) => (
                      <div key={item.month}>
                        <span className="dashboard-empty-slot" aria-hidden="true" />
                        <small>{bucketLabel(item.month)}</small>
                      </div>
                    ))}
                  </div>
                </div>
              ) : periodData ? (
                <>
                  {totals && (
                    <div className="dashboard-financial-totals" aria-label="Totais do período">
                      <div>
                        <span>Previsto</span>
                        <strong>{formatMoney(decimalAmount(totals.due), currency)}</strong>
                      </div>
                      <div>
                        <span>Recebido</span>
                        <strong>{formatMoney(decimalAmount(totals.received), currency)}</strong>
                      </div>
                      <div>
                        <span>Em aberto</span>
                        <strong>{formatMoney(decimalAmount(totals.outstanding), currency)}</strong>
                      </div>
                    </div>
                  )}
                  <section
                    className="monthly-chart"
                    aria-label={`Contas a receber por ${periodData.bucket === 'year' ? 'ano' : 'mês'}`}
                    style={{ '--chart-columns': series.length } as CSSProperties}
                  >
                    {series.map((item) => (
                      <article key={item.month}>
                        <div className="bar-track" aria-hidden="true">
                          <i
                            className="bar-due"
                            title={`Previsto: ${formatMoney(item.dueAmount, currency)}`}
                            style={{ height: barHeight(item.dueAmount, 4) }}
                          />
                          <i
                            className="bar-received"
                            title={`Recebido: ${formatMoney(item.receivedAmount, currency)}`}
                            style={{ height: barHeight(item.receivedAmount, 0) }}
                          />
                        </div>
                        <strong>{bucketLabel(item.month)}</strong>
                        <span>{formatMoney(item.outstandingAmount, currency)} em aberto</span>
                        <small>{item.installments} parcela(s)</small>
                      </article>
                    ))}
                  </section>
                  <div className="chart-legend">
                    <span>
                      <i className="legend-due" /> Previsto
                    </span>
                    <span>
                      <i className="legend-received" /> Recebido
                    </span>
                  </div>
                  <div
                    className="table-wrap embedded-table"
                    role="region"
                    aria-label={`Tabela de contas a receber por ${periodData.bucket === 'year' ? 'ano' : 'mês'}`}
                    tabIndex={0}
                  >
                    <table>
                      <thead>
                        <tr>
                          <th>{periodData.bucket === 'year' ? 'Ano' : 'Mês'}</th>
                          <th>Previsto</th>
                          <th>Recebido</th>
                          <th>Em aberto</th>
                          <th>Parcelas</th>
                        </tr>
                      </thead>
                      <tbody>
                        {series.map((item) => (
                          <tr key={`row-${item.month}`}>
                            <td>{bucketLabel(item.month)}</td>
                            <td>{formatMoney(item.dueAmount, currency)}</td>
                            <td>{formatMoney(item.receivedAmount, currency)}</td>
                            <td>{formatMoney(item.outstandingAmount, currency)}</td>
                            <td>{item.installments}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}
            </section>
            <aside
              className="surface dashboard-workspace"
              data-reveal
              aria-labelledby="dashboard-workspace-title"
            >
              <p className="eyebrow">Seu espaço de trabalho</p>
              <h2 id="dashboard-workspace-title">Acesso rápido</h2>
              <p className="dashboard-workspace-intro">
                {data && data.activeClients === 0 && data.activeMatters === 0
                  ? 'Organize os primeiros cadastros e acompanhe tudo por aqui.'
                  : 'Acesse as áreas principais da operação em um só lugar.'}
              </p>
              <nav aria-label="Acesso rápido aos módulos" className="dashboard-workspace-links">
                {availableLinks.map((link) => (
                  <button key={link.target} onClick={() => navigate(link.target)}>
                    <span>
                      <strong>{link.title}</strong>
                      <small>{link.detail}</small>
                    </span>
                    <span aria-hidden="true">↗</span>
                  </button>
                ))}
              </nav>
              {data &&
                ((allowedTargets.has('finance') && data.overdueReceivables > 0) ||
                  (allowedTargets.has('tasks') && data.openTasks > 0)) && (
                  <div className="dashboard-workspace-note">
                    <strong>Para acompanhar</strong>
                    {allowedTargets.has('finance') && data.overdueReceivables > 0 && (
                      <span>{data.overdueReceivables} título(s) vencido(s)</span>
                    )}
                    {allowedTargets.has('tasks') && data.openTasks > 0 && (
                      <span>{data.openTasks} tarefa(s) em aberto</span>
                    )}
                  </div>
                )}
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
