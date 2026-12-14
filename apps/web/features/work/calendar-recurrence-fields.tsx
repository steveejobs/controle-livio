'use client';

import { useState } from 'react';

function ruleParts(rule?: string | null) {
  const entries = new Map(rule?.split(';').map((part) => part.split('=') as [string, string]));
  return {
    frequency: entries.get('FREQ') ?? '',
    interval: Number(entries.get('INTERVAL') ?? 1),
    count: entries.get('COUNT') ?? '',
    until: entries.get('UNTIL')?.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3') ?? '',
  };
}

function makeRule(frequency: string, interval: number, count: string, until: string) {
  if (!frequency) return null;
  return [
    `FREQ=${frequency}`,
    interval !== 1 ? `INTERVAL=${interval}` : '',
    count ? `COUNT=${Number(count)}` : '',
    until ? `UNTIL=${until.replaceAll('-', '')}` : '',
  ]
    .filter(Boolean)
    .join(';');
}

export function changedRecurrence(form: FormData, previousRule?: string | null) {
  if (!form.has('frequency')) return undefined;
  const end = form.get('repeatEnd');
  const rule = makeRule(
    String(form.get('frequency') ?? ''),
    Number(form.get('repeatInterval') ?? 1),
    end === 'COUNT' ? String(form.get('repeatCount') ?? '') : '',
    end === 'DATE' ? String(form.get('repeatUntil') ?? '') : '',
  );
  const previous = ruleParts(previousRule);
  if (rule === makeRule(previous.frequency, previous.interval, previous.count, previous.until))
    return undefined;
  return rule;
}

export function recurrenceLabel(rule?: string | null) {
  const { frequency, interval, count, until } = ruleParts(rule);
  if (frequency !== 'DAILY' && frequency !== 'WEEKLY' && frequency !== 'MONTHLY') return undefined;
  const label = {
    DAILY: interval === 1 ? 'Diariamente' : `A cada ${interval} dias`,
    WEEKLY: interval === 1 ? 'Semanalmente' : `A cada ${interval} semanas`,
    MONTHLY: interval === 1 ? 'Mensalmente' : `A cada ${interval} meses`,
  }[frequency];
  if (until) return `${label} até ${until.split('-').reverse().join('/')}`;
  return count ? `${label} · ${count} ocorrências` : label;
}

export function CalendarRecurrenceFields({ rule }: { rule?: string | null }) {
  const initial = ruleParts(rule);
  const [frequency, setFrequency] = useState(initial.frequency);
  const [ending, setEnding] = useState(initial.until ? 'DATE' : initial.count ? 'COUNT' : '');
  return (
    <>
      <label>
        Repetição
        <select
          name="frequency"
          value={frequency}
          onChange={(event) => setFrequency(event.target.value)}
        >
          <option value="">Não repetir</option>
          <option value="DAILY">Diariamente</option>
          <option value="WEEKLY">Semanalmente</option>
          <option value="MONTHLY">Mensalmente</option>
        </select>
      </label>
      {frequency && (
        <>
          <label>
            Intervalo
            <input
              name="repeatInterval"
              type="number"
              min={1}
              max={99}
              required
              defaultValue={initial.interval}
            />
          </label>
          <label>
            Encerrar repetição
            <select
              name="repeatEnd"
              value={ending}
              onChange={(event) => setEnding(event.target.value)}
            >
              <option value="">Sem data final</option>
              <option value="DATE">Em uma data</option>
              <option value="COUNT">Após um número de ocorrências</option>
            </select>
          </label>
          {ending === 'DATE' && (
            <label>
              Data final da repetição
              <input name="repeatUntil" type="date" required defaultValue={initial.until} />
            </label>
          )}
          {ending === 'COUNT' && (
            <label>
              Número de ocorrências
              <input
                name="repeatCount"
                type="number"
                min={1}
                max={999}
                required
                defaultValue={initial.count}
              />
            </label>
          )}
        </>
      )}
    </>
  );
}
