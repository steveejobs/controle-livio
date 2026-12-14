'use client';

import { useState } from 'react';
import { ApiError, downloadApiFile } from '../../lib/api';
import { ListExamplePreview, type GuidePoint, type PreviewItem } from '../shared/empty-preview';
import { formatMoney } from '../shared/format';
import { useApiData } from '../shared/use-api-data';

type ReportResult = {
  basis: string;
  rows: Array<Record<string, unknown>>;
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};
const reportPageSize = 50;
const columnLabels: Readonly<Record<string, string>> = {
  period: 'Período',
  currency: 'Moeda',
  amount: 'Valor',
  payments: 'Pagamentos',
  installments: 'Parcelas',
  client: 'Cliente',
  matter: 'Processo',
  lawyer: 'Advogado',
  service: 'Serviço',
  bucket: 'Faixa de atraso',
  balance: 'Saldo',
  due_date: 'Vencimento',
  days_overdue: 'Dias de atraso',
  expected_amount: 'Recebíveis previstos',
  expected_expenses: 'Despesas previstas',
  expenses_due: 'Despesas a vencer',
  projected_net: 'Saldo projetado',
  received_amount: 'Recebido',
  paid_expenses: 'Despesas pagas',
  net_cash: 'Saldo de caixa',
  expected_receivables: 'Recebíveis previstos',
  pending_approval_expenses: 'Despesas em aprovação',
  open_installments: 'Parcelas em aberto',
  confirmed_payments: 'Pagamentos confirmados',
  approved_expenses: 'Despesas aprovadas',
  paid_expense_count: 'Despesas quitadas',
  paid_amount: 'Valor pago',
  remaining_amount: 'Saldo restante',
  overdue_balance: 'Saldo vencido',
  overdue_installments: 'Parcelas vencidas',
  oldest_due_date: 'Vencimento mais antigo',
  reference: 'Referência',
  payment_amount: 'Valor do pagamento',
  allocated_amount: 'Valor alocado',
  unapplied_amount: 'Valor sem alocação',
  status: 'Situação',
  id: 'Identificador',
  installment_id: 'ID da parcela',
  receivable_id: 'ID do recebível',
  client_id: 'ID do cliente',
  payment_id: 'ID do pagamento',
  lawyer_id: 'ID do advogado',
  matter_id: 'ID do processo',
  number: 'Número',
  title: 'Contrato',
  clientId: 'ID do cliente',
  serviceCode: 'Código do serviço',
  serviceName: 'Serviço',
  service_code: 'Código do serviço',
  fixedAmount: 'Valor fixo',
  startsAt: 'Início',
  endsAt: 'Fim',
};
const statusLabels: Readonly<Record<string, string>> = {
  CONFIRMED: 'Confirmado',
  PENDING: 'Pendente',
  REVERSED: 'Estornado',
  FAILED: 'Falhou',
};
const rangedReports = new Set([
  'receivables-due',
  'received',
  'accrual',
  'cash-flow',
  'cash-flow-by-client',
]);
const initialFrom = `${new Date().getFullYear()}-01-01`;
const initialTo = `${new Date().getFullYear() + 1}-01-01`;

const REPORT_GUIDE: readonly GuidePoint[] = [
  {
    label: 'Para que serve',
    text: 'Consolidar contas a receber, fluxo de caixa real x projetado, inadimplência e receita por advogado ou serviço.',
  },
  {
    label: 'Como usar',
    text: 'Escolha o relatório no seletor acima, ajuste o período e clique em “Exportar CSV” para abrir no Excel.',
  },
  {
    label: 'De onde vêm os dados',
    text: 'Tudo é calculado automaticamente a partir dos Contratos, Recebíveis, Pagamentos e Despesas cadastrados.',
  },
];

const REPORT_EXAMPLES: readonly PreviewItem[] = [
  {
    eyebrow: 'Contas a receber por mês · BRL',
    title: '2026-12 · Previsto R$ 18.500,00 · Recebido R$ 14.200,00',
    meta: 'Em aberto: R$ 4.300,00 · 9 parcelas agrupadas por mês',
    badge: '76,8% recebido',
  },
  {
    eyebrow: 'Fluxo de caixa real e projetado',
    title: 'Saldo líquido projetado · R$ 11.450,00',
    meta: 'Entradas confirmadas menos despesas aprovadas e pagas no período',
    badge: 'Positivo',
  },
  {
    eyebrow: 'Clientes inadimplentes',
    title: 'Exemplo · Carlos Mendes · 2 parcelas em atraso',
    meta: 'Saldo vencido: R$ 1.800,00 · Pronto para exportação CSV',
    badge: 'Em atraso',
  },
];

function cell(value: unknown, key: string, currency?: string) {
  if (
    typeof value === 'string' &&
    /(amount|balance|expenses|receivables|net_cash|projected_net)/i.test(key)
  )
    return formatMoney(value, currency ?? 'BRL');
  if (value === null || value === undefined) return '—';
  if (key === 'status' && typeof value === 'string') return statusLabels[value] ?? value;
  if (
    typeof value === 'string' &&
    /^(period|.*_date|startsAt|endsAt)$/.test(key) &&
    /^\d{4}-\d{2}-\d{2}/.test(value)
  )
    return value.slice(0, 10).split('-').reverse().join('/');
  return String(value);
}

export function ReportsCenter({
  permissions,
  isAdministrator,
}: {
  permissions: readonly string[];
  isAdministrator: boolean;
}) {
  const [report, setReport] = useState('receivables-due');
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [groupBy, setGroupBy] = useState('month');
  const [exportError, setExportError] = useState<string>();
  const [exporting, setExporting] = useState(false);
  const query = rangedReports.has(report) ? `?from=${from}&to=${to}&groupBy=${groupBy}` : '';
  const pageQuery = new URLSearchParams(query);
  pageQuery.set('page', String(page));
  pageQuery.set('pageSize', String(reportPageSize));
  const { data, error, reload, loading } = useApiData<ReportResult>(
    `/reports/${report}/page?${pageQuery}`,
  );
  const headers = data?.rows?.[0] ? Object.keys(data.rows[0]) : [];
  const exportCsv = async () => {
    setExportError(undefined);
    setExporting(true);
    try {
      await downloadApiFile(`/reports/${report}/export.csv${query}`, `livio-${report}.csv`);
    } catch (caught) {
      setExportError(caught instanceof ApiError ? caught.message : 'Não foi possível exportar.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <section>
      <header className="page-title">
        <div>
          <p>Análise financeira</p>
          <h1>Relatórios</h1>
          <span>
            Consulte contas a receber e resultados por período, com exportação CSV autenticada.
          </span>
        </div>
        {isAdministrator && permissions.includes('reports:export') && (
          <button className="secondary" disabled={exporting} onClick={() => void exportCsv()}>
            {exporting ? 'Exportando CSV…' : 'Exportar CSV'}
          </button>
        )}
      </header>
      <div className="surface report-filters" data-reveal>
        <label>
          Relatório
          <select
            value={report}
            onChange={(event) => {
              setReport(event.target.value);
              setPage(1);
            }}
          >
            <option value="receivables-due">Contas a receber por mês</option>
            <option value="received">Recebimentos</option>
            <option value="accrual">Competência</option>
            <option value="overdue">Títulos vencidos</option>
            <option value="aging">Faixas de atraso</option>
            <option value="cash-forecast">Previsão de caixa</option>
            <option value="cash-flow">Fluxo de caixa real e projetado</option>
            <option value="cash-flow-by-client">Caixa por cliente e processo</option>
            <option value="partial-payments">Pagamentos parciais</option>
            <option value="active-contracts">Contratos ativos</option>
            <option value="revenue-by-lawyer">Receita por advogado</option>
            <option value="revenue-by-service">Receita por serviço</option>
            <option value="delinquent-clients">Clientes inadimplentes</option>
            <option value="reconciliation">Conciliação</option>
          </select>
        </label>
        {rangedReports.has(report) && (
          <>
            <label>
              Data inicial
              <input
                type="date"
                value={from}
                onChange={(event) => {
                  setFrom(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label>
              Data final
              <input
                type="date"
                value={to}
                onChange={(event) => {
                  setTo(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label>
              Agrupar por
              <select
                value={groupBy}
                onChange={(event) => {
                  setGroupBy(event.target.value);
                  setPage(1);
                }}
              >
                <option value="day">Dia</option>
                <option value="week">Semana</option>
                <option value="month">Mês</option>
              </select>
            </label>
          </>
        )}
      </div>
      {exportError && (
        <div role="alert" className="notice notice-error">
          {exportError}
          <button onClick={() => void exportCsv()}>Tentar exportar novamente</button>
        </div>
      )}
      {error && (
        <div role="alert" className="notice notice-error">
          {error.message}
          <button onClick={reload}>Tentar novamente</button>
        </div>
      )}
      {!data && !error ? (
        <div className="loading" aria-label="Carregando relatório">
          <i />
          <i />
          <i />
        </div>
      ) : data && data.rows.length > 0 ? (
        <div
          className="surface table-wrap"
          data-reveal
          role="region"
          aria-label="Registros do relatório"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {headers.map((header) => (
                  <th key={header}>{columnLabels[header] ?? header.replaceAll('_', ' ')}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row, index) => (
                <tr key={index}>
                  {headers.map((header) => (
                    <td key={header}>
                      {cell(
                        row[header],
                        header,
                        typeof row.currency === 'string' ? row.currency : undefined,
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : data && data.total > 0 ? (
        <div className="surface empty">
          <strong>Esta página não tem registros</strong>
          <span>O relatório mudou. Volte à primeira página para consultar novamente.</span>
          <button type="button" className="secondary" onClick={() => setPage(1)}>
            Voltar à primeira página
          </button>
        </div>
      ) : data ? (
        <>
          <div className="empty">
            <strong>Sem dados no período</strong>
            <span>Altere os filtros ou cadastre recebíveis.</span>
          </div>
          <ListExamplePreview
            headline="Como ficam os Relatórios na prática"
            caption="Compare previsto x recebido, acompanhe atrasos e exporte planilhas prontas para contabilidade."
            guide={REPORT_GUIDE}
            items={REPORT_EXAMPLES}
          />
        </>
      ) : null}
      {data && data.pages > 1 && (
        <div className="list-more" aria-label="Paginação do relatório">
          <span aria-live="polite">
            Página {data.page} de {data.pages} · {data.total} registros
          </span>
          <button
            type="button"
            className="secondary"
            disabled={loading || page <= 1}
            onClick={() => setPage((value) => value - 1)}
          >
            Anterior
          </button>
          <button
            type="button"
            className="secondary"
            disabled={loading || page >= data.pages}
            onClick={() => setPage((value) => value + 1)}
          >
            Próxima
          </button>
        </div>
      )}
    </section>
  );
}
