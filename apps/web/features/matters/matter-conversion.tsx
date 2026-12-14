'use client';

import { useId, useState, type FormEvent } from 'react';

type Destination = { id: string; name: string };

export function MatterConversion({
  title,
  destinations,
  busy,
  onConvert,
}: {
  title: string;
  destinations: Destination[];
  busy: boolean;
  onConvert: (pipelineId: string) => Promise<void>;
}) {
  const formId = useId();
  const [expanded, setExpanded] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const pipelineId = new FormData(event.currentTarget).get('pipelineId');
    if (typeof pipelineId === 'string' && destinations.some(({ id }) => id === pipelineId)) {
      void onConvert(pipelineId);
    }
  };

  return (
    <>
      <button
        type="button"
        className="secondary"
        disabled={busy}
        aria-expanded={expanded}
        aria-controls={expanded ? formId : undefined}
        onClick={() => setExpanded((previous) => !previous)}
      >
        {expanded ? 'Cancelar conversão' : 'Converter em processo'}
      </button>
      {expanded && (
        <form id={formId} aria-label={`Converter ${title}`} onSubmit={submit}>
          {destinations.length > 0 ? (
            <>
              <label>
                Pipeline jurídico de destino
                <select name="pipelineId" required defaultValue="" disabled={busy}>
                  <option value="" disabled>
                    Selecione o pipeline
                  </option>
                  {destinations.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <button className="primary" type="submit" disabled={busy}>
                {busy ? 'Convertendo…' : 'Confirmar conversão'}
              </button>
            </>
          ) : (
            <p>Configure um pipeline jurídico com uma etapa ativa para converter a oportunidade.</p>
          )}
        </form>
      )}
    </>
  );
}
