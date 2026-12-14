'use client';

import { useState, type FormEvent } from 'react';
import { ApiError, api } from '../../lib/api';
import { useApiData } from '../shared/use-api-data';

type Party = { id: string; name: string; partyRole: string; side?: string | null };

export function MatterRecordActions({
  id,
  title,
  canUpdate,
  canArchive,
  onArchived,
}: {
  id: string;
  title: string;
  canUpdate: boolean;
  canArchive: boolean;
  onArchived: (id: string) => void;
}) {
  const [showParties, setShowParties] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean }>();
  const matter = useApiData<{ parties: Party[] }>(showParties ? `/matters/${id}` : undefined);

  const addParty = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = event.currentTarget;
    const form = new FormData(target);
    setBusy(true);
    setFeedback(undefined);
    try {
      await api(`/matters/${id}/parties`, {
        method: 'POST',
        body: JSON.stringify({
          name: form.get('name'),
          partyRole: form.get('partyRole'),
          side: form.get('side') || undefined,
          taxId: form.get('taxId') || undefined,
        }),
      });
      target.reset();
      setFeedback({ message: 'Parte adicionada.', error: false });
      matter.reload();
    } catch (error) {
      setFeedback({
        message: error instanceof ApiError ? error.message : 'Não foi possível adicionar a parte.',
        error: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const archive = async () => {
    if (!window.confirm(`Arquivar “${title}”? O processo sairá da lista ativa.`)) return;
    setBusy(true);
    setFeedback(undefined);
    try {
      await api(`/matters/${id}`, { method: 'DELETE' });
      onArchived(id);
    } catch (error) {
      setFeedback({
        message:
          error instanceof ApiError ? error.message : 'Não foi possível arquivar o processo.',
        error: true,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="form-actions">
        <button
          className="secondary"
          type="button"
          aria-expanded={showParties}
          aria-controls={showParties ? 'matter-parties' : undefined}
          onClick={() => setShowParties((previous) => !previous)}
        >
          Partes do processo
        </button>
        {canArchive && (
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={() => void archive()}
          >
            Arquivar processo
          </button>
        )}
      </div>
      {feedback && (
        <div
          role={feedback.error ? 'alert' : 'status'}
          className={`notice ${feedback.error ? 'notice-error' : 'notice-success'}`}
        >
          {feedback.message}
        </div>
      )}
      {showParties && (
        <section id="matter-parties" aria-label="Partes do processo">
          {!matter.data && !matter.error && <p role="status">Carregando partes…</p>}
          {matter.error && (
            <div role="alert">
              {matter.error.message}{' '}
              <button type="button" onClick={matter.reload}>
                Tentar novamente
              </button>
            </div>
          )}
          {matter.data?.parties.length ? (
            <ul className="record-list">
              {matter.data.parties.map((party) => (
                <li key={party.id}>
                  <strong>{party.name}</strong> <span>{party.partyRole}</span>
                  {party.side && <span> · {party.side}</span>}
                </li>
              ))}
            </ul>
          ) : matter.data ? (
            <p>Nenhuma parte cadastrada.</p>
          ) : null}
          {canUpdate && matter.data && (
            <form className="form-grid" onSubmit={addParty}>
              <label>
                Nome da parte
                <input name="name" required minLength={2} maxLength={240} />
              </label>
              <label>
                Papel no processo
                <input name="partyRole" required minLength={2} maxLength={120} />
              </label>
              <label>
                Polo
                <input name="side" maxLength={80} />
              </label>
              <label>
                CPF ou CNPJ
                <input name="taxId" inputMode="numeric" maxLength={24} />
              </label>
              <button className="primary form-wide" disabled={busy}>
                Adicionar parte
              </button>
            </form>
          )}
        </section>
      )}
    </>
  );
}
