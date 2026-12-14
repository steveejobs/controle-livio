'use client';

import { useState } from 'react';
import { ApiError, api } from '../../lib/api';

type Version = { id: string; version: number; fileName: string };

export function DocumentVersions({ documentId }: { documentId: string }) {
  const [versions, setVersions] = useState<Version[]>();
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string>();

  const load = async () => {
    setLoading(true);
    setFeedback(undefined);
    try {
      const result = await api<{ versions: Version[] }>(`/documents/${documentId}`);
      setVersions(result.versions);
    } catch (error) {
      setFeedback(
        error instanceof ApiError ? error.message : 'Não foi possível carregar as versões.',
      );
    } finally {
      setLoading(false);
    }
  };

  const download = async (version: number) => {
    setFeedback(undefined);
    try {
      const result = await api<{ url: string }>(
        `/documents/${documentId}/download-url?version=${version}`,
      );
      window.open(result.url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      setFeedback(error instanceof ApiError ? error.message : 'Não foi possível abrir o arquivo.');
    }
  };

  return (
    <details
      onToggle={(event) => {
        if (event.currentTarget.open) void load();
      }}
    >
      <summary>Versões e formatos</summary>
      {loading && <p role="status">Carregando versões…</p>}
      {feedback && <p role="alert">{feedback}</p>}
      {feedback && !versions && (
        <button type="button" className="table-action" onClick={() => void load()}>
          Tentar novamente
        </button>
      )}
      {versions?.length ? (
        <ul>
          {versions.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                className="table-action"
                onClick={() => void download(entry.version)}
              >
                {`Abrir versão ${entry.version} · ${entry.fileName}`}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        versions && <p>Nenhuma versão disponível.</p>
      )}
    </details>
  );
}
