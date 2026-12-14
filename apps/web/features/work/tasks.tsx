'use client';

import { Fragment, useState, type FormEvent } from 'react';
import { ApiError, api } from '../../lib/api';
import { ListExamplePreview, type GuidePoint, type PreviewItem } from '../shared/empty-preview';
import { formatDate } from '../shared/format';
import { LoadMore } from '../shared/load-more';
import { useApiData } from '../shared/use-api-data';
import { usePaginatedData } from '../shared/use-paginated-data';

const TASK_GUIDE: readonly GuidePoint[] = [
  {
    label: 'Para que serve',
    text: 'Distribuir afazeres internos da equipe com responsável, prioridade, prazo e histórico de comentários.',
  },
  {
    label: 'Como usar',
    text: 'Clique em “Nova tarefa”, escolha quem executa e o prazo; depois atualize o status ou marque como concluída.',
  },
  {
    label: 'Alertas',
    text: 'Você pode agendar lembretes dentro de cada tarefa para receber aviso automático em Notificações.',
  },
];

const TASK_EXAMPLES: readonly PreviewItem[] = [
  {
    eyebrow: 'Exemplo · Prazo hoje · Lembrete interno ativo',
    title: 'Protocolar contestação do cliente',
    meta: 'Responsável: Dr. Gabriel · Comentários e histórico ficam registrados na própria tarefa',
    badge: 'Urgente',
  },
  {
    eyebrow: 'Exemplo · Prazo em 2 dias · Secretaria',
    title: 'Confirmar documentos e procuração assinada',
    meta: 'Responsável: Secretaria · Altere o status ou conclua em 1 clique',
    badge: 'Média',
  },
];

type Task = {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority: string;
  dueAt?: string;
  reminders?: Array<{ id: string; remindAt: string }>;
};
type TaskComment = { id: string; body: string; createdAt: string };

const statuses = [
  ['OPEN', 'Aberta'],
  ['IN_PROGRESS', 'Em andamento'],
  ['BLOCKED', 'Bloqueada'],
  ['COMPLETED', 'Concluída'],
  ['CANCELLED', 'Cancelada'],
] as const;
const priorities = [
  ['LOW', 'Baixa'],
  ['MEDIUM', 'Média'],
  ['HIGH', 'Alta'],
  ['URGENT', 'Urgente'],
] as const;

export function Tasks({ permissions }: { permissions: readonly string[] }) {
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const filters = new URLSearchParams();
  if (statusFilter) filters.set('status', statusFilter);
  if (priorityFilter) filters.set('priority', priorityFilter);
  const tasks = useApiData<Task[]>(filters.size ? `/tasks?${filters}` : '/tasks');
  const [showForm, setShowForm] = useState(false);
  const [expanded, setExpanded] = useState<string>();
  const [feedback, setFeedback] = useState<string>();
  const [busy, setBusy] = useState(false);
  const canCreate = permissions.includes('tasks:create');
  const canUpdate = permissions.includes('tasks:update');
  const responsibles = useApiData<Array<{ id: string; fullName: string }>>(
    showForm && canCreate ? '/tasks/responsibles' : undefined,
  );
  const comments = usePaginatedData<TaskComment>(
    expanded ? `/tasks/${expanded}/comments` : undefined,
  );

  const perform = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setFeedback(undefined);
    try {
      await action();
      setFeedback(success);
      tasks.reload();
      return true;
    } catch (error) {
      setFeedback(`Erro: ${error instanceof ApiError ? error.message : 'operação não concluída'}`);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const create = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = event.currentTarget;
    const form = new FormData(target);
    void perform(
      () =>
        api('/tasks', {
          method: 'POST',
          body: JSON.stringify({
            title: form.get('title'),
            description: form.get('description') || undefined,
            status: 'OPEN',
            priority: form.get('priority'),
            assigneeId: form.get('assigneeId') || undefined,
            dueAt: form.get('dueAt')
              ? new Date(String(form.get('dueAt'))).toISOString()
              : undefined,
          }),
        }),
      'Tarefa criada.',
    ).then((ok) => {
      if (ok) {
        target.reset();
        setShowForm(false);
      }
    });
  };

  const update = (task: Task, changes: Record<string, unknown>) =>
    perform(
      () => api(`/tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify(changes) }),
      'Tarefa atualizada.',
    );

  const addDetail = (
    event: FormEvent<HTMLFormElement>,
    task: Task,
    kind: 'comment' | 'reminder',
  ) => {
    event.preventDefault();
    const target = event.currentTarget;
    const form = new FormData(target);
    const path = kind === 'comment' ? 'comments' : 'reminders';
    const payload =
      kind === 'comment'
        ? { body: form.get('body') }
        : { remindAt: new Date(String(form.get('remindAt'))).toISOString() };
    void perform(
      () => api(`/tasks/${task.id}/${path}`, { method: 'POST', body: JSON.stringify(payload) }),
      kind === 'comment' ? 'Comentário adicionado.' : 'Lembrete programado.',
    ).then((ok) => {
      if (ok) {
        target.reset();
        if (kind === 'comment') comments.reload();
      }
    });
  };

  return (
    <section>
      <header className="page-title">
        <div>
          <p>Operação</p>
          <h1>Tarefas</h1>
          <span>Crie, priorize, acompanhe, conclua e programe lembretes.</span>
        </div>
        {canCreate && (
          <button className="primary" onClick={() => setShowForm((value) => !value)}>
            {showForm ? 'Fechar' : 'Nova tarefa'}
          </button>
        )}
      </header>
      <div className="surface report-filters" role="group" aria-label="Filtrar tarefas">
        <label>
          Filtrar por status
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">Todos os status</option>
            {statuses.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Filtrar por prioridade
          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
          >
            <option value="">Todas as prioridades</option>
            {priorities.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {feedback && (
        <div
          role="status"
          className={feedback.startsWith('Erro:') ? 'notice notice-error' : 'notice notice-success'}
        >
          {feedback}
        </div>
      )}
      {showForm && canCreate && (
        <form className="surface form-grid" onSubmit={create}>
          <label>
            O que precisa ser feito
            <input name="title" required minLength={2} />
          </label>
          <label>
            Prioridade
            <select name="priority" defaultValue="MEDIUM">
              {priorities.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Prazo
            <input name="dueAt" type="datetime-local" />
          </label>
          <label>
            Responsável
            <select name="assigneeId" disabled={!responsibles.data}>
              <option value="">Sem responsável</option>
              {responsibles.data?.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.fullName}
                </option>
              ))}
            </select>
          </label>
          {responsibles.error && (
            <div role="alert" className="notice notice-error form-wide">
              Não foi possível carregar a equipe.{' '}
              <button type="button" onClick={responsibles.reload}>
                Tentar novamente
              </button>
            </div>
          )}
          <label className="form-wide">
            Detalhes da tarefa (opcional)
            <textarea name="description" rows={3} maxLength={10_000} />
          </label>
          <button className="primary form-wide" disabled={busy}>
            Criar tarefa
          </button>
        </form>
      )}
      {tasks.error && (
        <div role="alert" className="notice notice-error">
          {tasks.error.message} <button onClick={tasks.reload}>Tentar novamente</button>
        </div>
      )}
      {!tasks.data && !tasks.error ? (
        <div className="loading" role="status" aria-label="Carregando tarefas">
          <i />
          <i />
          <i />
        </div>
      ) : tasks.data?.length ? (
        <div className="surface table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarefa</th>
                <th>Prioridade</th>
                <th>Status</th>
                <th>Prazo</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {tasks.data.map((task) => (
                <Fragment key={task.id}>
                  <tr>
                    <td>
                      <strong>{task.title}</strong>
                      <small>{task.description}</small>
                    </td>
                    <td>
                      {canUpdate ? (
                        <select
                          value={task.priority}
                          disabled={busy}
                          onChange={(event) => void update(task, { priority: event.target.value })}
                          aria-label={`Prioridade de ${task.title}`}
                        >
                          {priorities.map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        priorities.find(([value]) => value === task.priority)?.[1]
                      )}
                    </td>
                    <td>
                      {canUpdate ? (
                        <select
                          value={task.status}
                          disabled={busy}
                          onChange={(event) => void update(task, { status: event.target.value })}
                          aria-label={`Status de ${task.title}`}
                        >
                          {statuses.map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        statuses.find(([value]) => value === task.status)?.[1]
                      )}
                    </td>
                    <td>{formatDate(task.dueAt)}</td>
                    <td>
                      <button
                        type="button"
                        className="table-action"
                        aria-expanded={expanded === task.id}
                        onClick={() => setExpanded(expanded === task.id ? undefined : task.id)}
                      >
                        {expanded === task.id ? 'Fechar' : 'Detalhes'}
                      </button>
                    </td>
                  </tr>
                  {expanded === task.id && (
                    <tr>
                      <td className="expanded-cell" colSpan={5}>
                        {canUpdate && (
                          <div className="client-grid">
                            <form
                              className="stack-form"
                              onSubmit={(event) => addDetail(event, task, 'comment')}
                            >
                              <label>
                                Comentário
                                <textarea required name="body" rows={2} />
                              </label>
                              <button className="secondary" disabled={busy}>
                                Adicionar comentário
                              </button>
                            </form>
                            <form
                              className="stack-form"
                              onSubmit={(event) => addDetail(event, task, 'reminder')}
                            >
                              <label>
                                Lembrar em
                                <input required name="remindAt" type="datetime-local" />
                              </label>
                              <button className="secondary" disabled={busy}>
                                Programar lembrete
                              </button>
                              {!!task.reminders?.length && (
                                <small>{task.reminders.length} lembrete(s) pendente(s)</small>
                              )}
                            </form>
                          </div>
                        )}
                        <TaskComments comments={comments} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      ) : tasks.data && !tasks.error ? (
        <>
          <div className="empty">
            <strong>{filters.size ? 'Nenhuma tarefa com esses filtros' : 'Nenhuma tarefa'}</strong>
            {filters.size ? (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setStatusFilter('');
                  setPriorityFilter('');
                }}
              >
                Limpar filtros
              </button>
            ) : canCreate ? (
              <button className="primary" onClick={() => setShowForm(true)}>
                Criar primeira tarefa
              </button>
            ) : (
              <span>As tarefas disponíveis para seu perfil aparecerão aqui.</span>
            )}
          </div>
          {!filters.size && (
            <ListExamplePreview
              headline="Como ficam as Tarefas na prática"
              caption="Delegue atividades com prazo, prioridade, lembretes internos e comentários registrados."
              guide={TASK_GUIDE}
              items={TASK_EXAMPLES}
            />
          )}
        </>
      ) : null}
    </section>
  );
}

function TaskComments({
  comments,
}: {
  comments: ReturnType<typeof usePaginatedData<TaskComment>>;
}) {
  return (
    <section>
      <h2>Comentários da tarefa</h2>
      {comments.loading && !comments.data && <p role="status">Carregando comentários…</p>}
      {comments.error && !comments.data && (
        <div role="alert">
          {comments.error.message}{' '}
          <button type="button" onClick={comments.retry}>
            Tentar novamente
          </button>
        </div>
      )}
      {comments.data && (
        <>
          {comments.data.items.length ? (
            <ul className="record-list">
              {comments.data.items.map((comment) => (
                <li key={comment.id}>
                  <time dateTime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
                  <p>{comment.body}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nenhum comentário.</p>
          )}
          <LoadMore
            shown={comments.data.items.length}
            total={comments.data.total}
            loading={comments.loading}
            error={comments.error}
            onLoad={comments.loadMore}
            onRetry={comments.retry}
          />
        </>
      )}
    </section>
  );
}
