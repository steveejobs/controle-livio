'use client';

import { useState, type FormEvent } from 'react';
import { ApiError, api } from '../../lib/api';
import { ListExamplePreview, type GuidePoint, type PreviewItem } from '../shared/empty-preview';
import { useApiData } from '../shared/use-api-data';
import {
  CalendarRecurrenceFields,
  changedRecurrence,
  recurrenceLabel,
} from './calendar-recurrence-fields';
import { HearingReminderOptions } from './hearing-reminder-options';

const CALENDAR_GUIDE: readonly GuidePoint[] = [
  {
    label: 'Para que serve',
    text: 'Centralizar audiências, prazos jurídicos e reuniões do escritório em um único calendário no fuso local.',
  },
  {
    label: 'Como usar',
    text: 'Clique em “Novo compromisso” para agendar um evento único ou recorrente e filtre a lista por período.',
  },
  {
    label: 'Controle de séries',
    text: 'Em compromissos repetidos, você pode editar só uma data, alterar as próximas ou pausar toda a série.',
  },
];

const CALENDAR_EXAMPLES: readonly PreviewItem[] = [
  {
    eyebrow: 'Exemplo · Audiência · Lembrete automático antes do horário',
    title: 'Audiência de conciliação — 2ª Vara Cível',
    meta: 'Local: Videoconferência · Vinculada ao processo e com notificação automática',
    badge: 'Agendada',
  },
  {
    eyebrow: 'Exemplo · Recorrência semanal · Toda segunda-feira às 09:00',
    title: 'Reunião de alinhamento de prazos da equipe',
    meta: 'Você pode editar uma única ocorrência, pausar ou retomar toda a série',
    badge: 'Recorrente',
  },
];

type CalendarEvent = {
  id: string;
  title: string;
  description?: string;
  type: 'HEARING' | 'MEETING' | 'LEGAL_DEADLINE' | 'APPOINTMENT' | 'OTHER';
  status?: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
  startsAt: string;
  endsAt: string;
  timezone: string;
  location?: string;
  allDay: boolean;
  reminderMinutes?: number[];
  recurrenceRule?: string | null;
  recurrence?: {
    seriesId: string;
    originalStartsAt: string;
    paused: boolean;
    seriesPaused: boolean;
    seriesStatus: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED';
  };
};

const eventTypes = [
  ['HEARING', 'Audiência'],
  ['MEETING', 'Reunião'],
  ['LEGAL_DEADLINE', 'Prazo jurídico'],
  ['APPOINTMENT', 'Compromisso'],
  ['OTHER', 'Outro'],
] as const;

type RecurrenceScope = 'OCCURRENCE' | 'FOLLOWING';

function occurrenceKey(event: CalendarEvent) {
  return event.recurrence ? `${event.id}:${event.recurrence.originalStartsAt}` : event.id;
}

function localDateTime(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function EventForm({
  event,
  busy,
  onCancel,
  onSave,
}: {
  event?: CalendarEvent;
  busy: boolean;
  onCancel: () => void;
  onSave: (payload: Record<string, unknown>, scope: RecurrenceScope) => Promise<void>;
}) {
  const [eventType, setEventType] = useState<CalendarEvent['type']>(event?.type ?? 'MEETING');
  const [reminderMinutes, setReminderMinutes] = useState(event?.reminderMinutes ?? [60, 30, 10]);
  const [scope, setScope] = useState<RecurrenceScope>('OCCURRENCE');
  const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const submit = (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    const form = new FormData(formEvent.currentTarget);
    void onSave(
      {
        title: form.get('title'),
        description: form.get('description') || (event ? null : undefined),
        type: eventType,
        startsAt: new Date(String(form.get('startsAt'))).toISOString(),
        endsAt: new Date(String(form.get('endsAt'))).toISOString(),
        location: form.get('location') || (event ? null : undefined),
        allDay: form.get('allDay') === 'on',
        recurrenceRule: changedRecurrence(form, event?.recurrenceRule),
        ...(eventType === 'HEARING' ? { reminderMinutes } : {}),
        ...(event ? { status: form.get('status') } : { timezone: localTimezone }),
      },
      scope,
    );
  };
  return (
    <form className="surface form-grid" onSubmit={submit}>
      <label>
        Nome do compromisso
        <input name="title" required minLength={2} defaultValue={event?.title} />
      </label>
      <label>
        Tipo de compromisso
        <select
          name="type"
          value={eventType}
          onChange={(change) => setEventType(change.target.value as CalendarEvent['type'])}
        >
          {eventTypes.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {eventType === 'HEARING' && (
        <HearingReminderOptions value={reminderMinutes} onChange={setReminderMinutes} />
      )}
      {event && (
        <label>
          Situação
          <select name="status" defaultValue={event.status ?? 'SCHEDULED'}>
            <option value="SCHEDULED">Agendada</option>
            <option value="COMPLETED">Realizada</option>
            <option value="CANCELLED">Cancelada</option>
          </select>
        </label>
      )}
      {event?.recurrence && (
        <label>
          Aplicar alteração
          <select
            value={scope}
            onChange={(change) => setScope(change.target.value as RecurrenceScope)}
          >
            <option value="OCCURRENCE">Só este compromisso</option>
            <option value="FOLLOWING">Este e os próximos</option>
          </select>
        </label>
      )}
      <p className="form-wide">Horários no fuso deste dispositivo ({localTimezone}).</p>
      <label>
        Início
        <input
          name="startsAt"
          type="datetime-local"
          required
          defaultValue={localDateTime(event?.startsAt)}
        />
      </label>
      <label>
        Fim
        <input
          name="endsAt"
          type="datetime-local"
          required
          defaultValue={localDateTime(event?.endsAt)}
        />
      </label>
      <label>
        Local
        <input name="location" maxLength={500} defaultValue={event?.location} />
      </label>
      {(!event?.recurrence || scope === 'FOLLOWING') && (
        <CalendarRecurrenceFields rule={event?.recurrenceRule} />
      )}
      <label className="form-wide">
        Detalhes do compromisso (opcional)
        <textarea
          name="description"
          rows={3}
          maxLength={10_000}
          defaultValue={event?.description}
        />
      </label>
      <label className="check">
        <input name="allDay" type="checkbox" defaultChecked={event?.allDay} /> Dia inteiro
      </label>
      <div className="form-actions form-wide">
        <button className="primary" disabled={busy}>
          {busy ? 'Salvando…' : event ? 'Salvar evento' : 'Criar evento'}
        </button>
        <button className="secondary" type="button" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function Calendar({ permissions }: { permissions: readonly string[] }) {
  const [period, setPeriod] = useState('');
  const events = useApiData<CalendarEvent[]>(`/calendar-events${period}`);
  const [editing, setEditing] = useState<CalendarEvent | 'new'>();
  const [feedback, setFeedback] = useState<string>();
  const [busy, setBusy] = useState(false);
  const canCreate = permissions.includes('calendar:create');
  const canUpdate = permissions.includes('calendar:update');

  const save = async (payload: Record<string, unknown>, scope: RecurrenceScope) => {
    if (!editing) return;
    setBusy(true);
    setFeedback(undefined);
    try {
      const recurrence = editing === 'new' ? undefined : editing.recurrence;
      const path = editing === 'new' ? '/calendar-events' : `/calendar-events/${editing.id}`;
      await api(recurrence ? `${path}/occurrences` : path, {
        method: editing === 'new' ? 'POST' : 'PATCH',
        body: JSON.stringify(
          recurrence
            ? { originalStartsAt: recurrence.originalStartsAt, scope, changes: payload }
            : payload,
        ),
      });
      setFeedback(editing === 'new' ? 'Compromisso criado.' : 'Compromisso atualizado.');
      setEditing(undefined);
      events.reload();
    } catch (error) {
      setFeedback(`Erro: ${error instanceof ApiError ? error.message : 'não foi possível salvar'}`);
    } finally {
      setBusy(false);
    }
  };

  const controlSeries = async (id: string, action: 'PAUSE' | 'RESUME') => {
    setBusy(true);
    setFeedback(undefined);
    try {
      await api(`/calendar-events/${id}/series`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      setFeedback(action === 'PAUSE' ? 'Série pausada.' : 'Série retomada.');
      events.reload();
    } catch (error) {
      setFeedback(
        `Erro: ${error instanceof ApiError ? error.message : 'não foi possível alterar a série'}`,
      );
    } finally {
      setBusy(false);
    }
  };

  const changePeriod = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const from = new Date(`${fields.get('from')}T00:00:00`);
    const to = new Date(`${fields.get('to')}T00:00:00`);
    to.setDate(to.getDate() + 1);
    if (
      !Number.isFinite(from.getTime()) ||
      !Number.isFinite(to.getTime()) ||
      to <= from ||
      to.getTime() - from.getTime() > 366 * 86_400_000
    ) {
      setFeedback('Erro: selecione um período válido de até 366 dias.');
      return;
    }
    setFeedback(undefined);
    setPeriod(`?${new URLSearchParams({ from: from.toISOString(), to: to.toISOString() })}`);
  };

  const range = (event: CalendarEvent) => {
    try {
      const format = new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: event.allDay ? undefined : 'short',
        timeZone: event.timezone,
      });
      return `${format.format(new Date(event.startsAt))} – ${format.format(new Date(event.endsAt))}`;
    } catch {
      return `${new Date(event.startsAt).toLocaleString('pt-BR')} – ${new Date(event.endsAt).toLocaleString('pt-BR')}`;
    }
  };

  const firstOccurrence = new Map<string, string>();
  for (const event of events.data ?? []) {
    if (event.recurrence && !firstOccurrence.has(event.id))
      firstOccurrence.set(event.id, event.recurrence.originalStartsAt);
  }

  return (
    <section>
      <header className="page-title">
        <div>
          <p>Organização</p>
          <h1>Agenda</h1>
          <span>
            Audiências do contrato entram como agendadas. O responsável recebe os avisos
            configurados.
          </span>
        </div>
        {canCreate && (
          <button className="primary" onClick={() => setEditing('new')}>
            Novo compromisso
          </button>
        )}
      </header>
      <form className="surface form-grid" onSubmit={changePeriod}>
        <label>
          Agenda a partir de
          <input type="date" name="from" required />
        </label>
        <label>
          Agenda até
          <input type="date" name="to" required />
        </label>
        <div className="form-actions form-wide">
          <button type="submit" className="secondary">
            Ver período
          </button>
          {period && (
            <button type="reset" className="secondary" onClick={() => setPeriod('')}>
              Limpar período
            </button>
          )}
        </div>
      </form>
      {feedback && (
        <div
          role="status"
          className={feedback.startsWith('Erro:') ? 'notice notice-error' : 'notice notice-success'}
        >
          {feedback}
        </div>
      )}
      {events.error && (
        <div role="alert" className="notice notice-error">
          {events.error.message} <button onClick={events.reload}>Tentar novamente</button>
        </div>
      )}
      {editing && (
        <EventForm
          key={editing === 'new' ? 'new' : occurrenceKey(editing)}
          event={editing === 'new' ? undefined : editing}
          busy={busy}
          onCancel={() => setEditing(undefined)}
          onSave={save}
        />
      )}
      {!events.data && !events.error ? (
        <div className="loading" role="status" aria-label="Carregando agenda">
          <i />
          <i />
          <i />
        </div>
      ) : events.data?.length ? (
        <div className="agenda">
          {events.data.map((event) => (
            <article className="surface" key={occurrenceKey(event)}>
              <span>{range(event)}</span>
              <h2>{event.title}</h2>
              <p>
                {eventTypes.find(([value]) => value === event.type)?.[1] ?? event.type}
                {event.location ? ` · ${event.location}` : ''}
                {` · ${event.status === 'COMPLETED' ? 'Realizada' : event.status === 'CANCELLED' ? 'Cancelada' : event.recurrence?.paused ? 'Em pausa' : 'Agendada'}`}
              </p>
              {event.description && <small>{event.description}</small>}
              {recurrenceLabel(event.recurrenceRule) && (
                <small>{recurrenceLabel(event.recurrenceRule)}</small>
              )}
              {canUpdate &&
                (!event.recurrence || event.recurrence.seriesStatus === 'SCHEDULED') && (
                  <button className="table-action" onClick={() => setEditing(event)}>
                    Editar
                  </button>
                )}
              {canUpdate &&
                event.recurrence?.seriesStatus === 'SCHEDULED' &&
                firstOccurrence.get(event.id) === event.recurrence.originalStartsAt && (
                  <button
                    type="button"
                    className="table-action"
                    disabled={busy}
                    onClick={() =>
                      void controlSeries(
                        event.id,
                        event.recurrence?.seriesPaused ? 'RESUME' : 'PAUSE',
                      )
                    }
                  >
                    {event.recurrence.seriesPaused ? 'Retomar série' : 'Pausar série'}
                  </button>
                )}
            </article>
          ))}
        </div>
      ) : events.data && !events.error ? (
        <>
          <div className="empty">
            <strong>Nenhum compromisso agendado</strong>
            <span>
              {period
                ? 'Limpe o período para consultar outras datas.'
                : canCreate
                  ? 'Use “Novo compromisso” para começar.'
                  : 'Os compromissos disponíveis para seu perfil aparecerão aqui.'}
            </span>
          </div>
          {!period && (
            <ListExamplePreview
              headline="Como fica a Agenda na prática"
              caption="Audiências, prazos e reuniões recorrentes com avisos automáticos no fuso do escritório."
              guide={CALENDAR_GUIDE}
              items={CALENDAR_EXAMPLES}
            />
          )}
        </>
      ) : null}
    </section>
  );
}
