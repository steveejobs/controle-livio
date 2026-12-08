'use client';

import { useState, type FormEvent } from 'react';
import { ApiError, api } from '../../lib/api';
import { ListExamplePreview, type GuidePoint, type PreviewItem } from '../shared/empty-preview';
import { useApiData } from '../shared/use-api-data';

type Stage = {
  id: string;
  name: string;
  position: number;
  color?: string;
  isTerminal: boolean;
  isActive?: boolean;
};
type Pipeline = { id: string; name: string; kind: string; stages: Stage[] };

const pipelineKindLabels: Record<string, string> = {
  COMMERCIAL: 'Comercial',
  LEGAL: 'Jurídico',
  COLLECTION: 'Cobrança',
};

const PIPELINE_GUIDE: readonly GuidePoint[] = [
  {
    label: 'Para que serve',
    text: 'Definir as colunas de trabalho que aparecem nos quadros de Processos, CRM comercial e Cobrança.',
  },
  {
    label: 'Como usar',
    text: 'Clique em “Criar fluxo jurídico padrão” para começar em 1 clique, ou em “Novo pipeline” para montar do zero.',
  },
  {
    label: 'Personalização',
    text: 'Depois de criado, você pode adicionar etapas, trocar cores, marcar etapas finais e ativar ou desativar fases.',
  },
];

const PIPELINE_EXAMPLES: readonly PreviewItem[] = [
  {
    eyebrow: 'Fluxo Jurídico · aparece em Processos e CRM',
    title: 'Processos jurídicos',
    meta: 'Etapas: Triagem → Petição inicial → Em andamento → Audiência → Encerrado',
    badge: 'Jurídico',
  },
  {
    eyebrow: 'Fluxo Comercial · aparece em CRM jurídico e comercial',
    title: 'Atendimento comercial',
    meta: 'Etapas: Novo contato → Proposta enviada → Fechado (converte para processo)',
    badge: 'Comercial',
  },
  {
    eyebrow: 'Fluxo de Cobrança · aparece em Cobrança',
    title: 'Cobrança e acordos',
    meta: 'Etapas: Contato inicial → Em negociação → Acordo fechado',
    badge: 'Cobrança',
  },
];

const DEFAULT_LEGAL_PIPELINE = {
  name: 'Processos jurídicos',
  kind: 'LEGAL',
  stages: [
    { name: 'Triagem', position: 0, color: '#4e7969', isTerminal: false },
    { name: 'Petição inicial', position: 1, color: '#2d6a8e', isTerminal: false },
    { name: 'Em andamento', position: 2, color: '#3b6d5c', isTerminal: false },
    { name: 'Audiência', position: 3, color: '#9c6626', isTerminal: false },
    { name: 'Encerrado', position: 4, color: '#173f38', isTerminal: true },
  ],
};

export function Pipelines({ permissions }: { permissions: readonly string[] }) {
  const canManage = permissions.includes('pipelines:manage');
  const pipelines = useApiData<Pipeline[]>(
    canManage ? '/pipelines?includeInactive=true' : '/pipelines',
  );
  const [showForm, setShowForm] = useState(false);
  const [addingTo, setAddingTo] = useState<string>();
  const [feedback, setFeedback] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [pipelineKind, setPipelineKind] = useState('LEGAL');
  const firstStageHint =
    pipelineKind === 'COMMERCIAL'
      ? 'Novo contato'
      : pipelineKind === 'COLLECTION'
        ? 'A vencer'
        : 'Triagem';

  const perform = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setFeedback(undefined);
    try {
      await action();
      setFeedback(success);
      pipelines.reload();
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
        api('/pipelines', {
          method: 'POST',
          body: JSON.stringify({
            name: form.get('name'),
            kind: form.get('kind'),
            stages: [
              {
                name: form.get('stageName'),
                position: 0,
                color: form.get('color'),
                isTerminal: false,
              },
            ],
          }),
        }),
      'Pipeline criado.',
    ).then((ok) => {
      if (ok) {
        target.reset();
        setPipelineKind('LEGAL');
        setShowForm(false);
      }
    });
  };

  const addStage = (event: FormEvent<HTMLFormElement>, pipeline: Pipeline) => {
    event.preventDefault();
    const target = event.currentTarget;
    const form = new FormData(target);
    const lastPosition = pipeline.stages.reduce((max, stage) => Math.max(max, stage.position), -1);
    void perform(
      () =>
        api(`/pipelines/${pipeline.id}/stages`, {
          method: 'POST',
          body: JSON.stringify({
            name: form.get('name'),
            position: lastPosition + 1,
            color: form.get('color'),
            isTerminal: form.get('isTerminal') === 'on',
          }),
        }),
      'Etapa adicionada.',
    ).then((ok) => {
      if (ok) setAddingTo(undefined);
    });
  };

  const updateStage = (pipelineId: string, stage: Stage, changes: Record<string, unknown>) =>
    perform(
      () =>
        api(`/pipelines/${pipelineId}/stages/${stage.id}`, {
          method: 'PATCH',
          body: JSON.stringify(changes),
        }),
      'Etapa atualizada.',
    );

  return (
    <section>
      <header className="page-title">
        <div>
          <p>Administração</p>
          <h1>Pipelines</h1>
          <span>Configure fluxos comerciais, jurídicos e de cobrança.</span>
        </div>
        {canManage && (
          <button className="primary" onClick={() => setShowForm((value) => !value)}>
            {showForm ? 'Fechar' : 'Novo pipeline'}
          </button>
        )}
      </header>
      {feedback && (
        <div
          role="status"
          className={feedback.startsWith('Erro:') ? 'notice notice-error' : 'notice notice-success'}
        >
          {feedback}
        </div>
      )}
      {showForm && canManage && (
        <form className="surface form-grid" onSubmit={create}>
          <label>
            Nome do fluxo
            <input required minLength={2} name="name" />
          </label>
          <label>
            Tipo de fluxo
            <select
              required
              name="kind"
              value={pipelineKind}
              onChange={(event) => setPipelineKind(event.target.value)}
            >
              <option value="COMMERCIAL">Comercial</option>
              <option value="LEGAL">Jurídico</option>
              <option value="COLLECTION">Cobrança</option>
            </select>
          </label>
          <label>
            Nome da primeira etapa
            <input required minLength={2} name="stageName" placeholder={firstStageHint} />
          </label>
          <label>
            Cor da etapa
            <input required type="color" name="color" defaultValue="#5f766d" />
          </label>
          <button className="primary form-wide" disabled={busy}>
            Criar pipeline
          </button>
        </form>
      )}
      {pipelines.error && (
        <div role="alert" className="notice notice-error">
          {pipelines.error.message}
          <button onClick={pipelines.reload}>Tentar novamente</button>
        </div>
      )}
      {!pipelines.data && !pipelines.error ? (
        <div className="loading" aria-label="Carregando pipelines">
          <i />
          <i />
          <i />
        </div>
      ) : pipelines.data?.length ? (
        <div className="pipeline-list">
          {pipelines.data.map((pipeline) => (
            <article className="surface" key={pipeline.id}>
              <h2>{pipeline.name}</h2>
              <p>{pipelineKindLabels[pipeline.kind] ?? pipeline.kind}</p>
              <ol>
                {[...pipeline.stages]
                  .sort((a, b) => a.position - b.position)
                  .map((stage) => (
                    <li key={stage.id}>
                      <i style={{ backgroundColor: stage.color ?? '#5f766d' }} />
                      {stage.name}
                      {stage.isTerminal && <span className="badge">Final</span>}
                      {canManage && (
                        <button
                          className="table-action"
                          disabled={busy}
                          onClick={() =>
                            void updateStage(pipeline.id, stage, {
                              isActive: stage.isActive === false,
                            })
                          }
                        >
                          {stage.isActive === false ? 'Ativar' : 'Desativar'}
                        </button>
                      )}
                    </li>
                  ))}
              </ol>
              {canManage && (
                <button
                  className="secondary"
                  onClick={() => setAddingTo(addingTo === pipeline.id ? undefined : pipeline.id)}
                >
                  Adicionar etapa
                </button>
              )}
              {addingTo === pipeline.id && (
                <form
                  className="stack-form compact-form"
                  onSubmit={(event) => addStage(event, pipeline)}
                >
                  <label>
                    Nome da etapa
                    <input required minLength={2} name="name" />
                  </label>
                  <label>
                    Cor da etapa
                    <input required type="color" name="color" defaultValue="#5f766d" />
                  </label>
                  <label className="check">
                    <input type="checkbox" name="isTerminal" /> Etapa final
                  </label>
                  <button className="primary" disabled={busy}>
                    Adicionar
                  </button>
                </form>
              )}
            </article>
          ))}
        </div>
      ) : (
        <>
          <div className="empty">
            <strong>Nenhum pipeline</strong>
            <span>
              Crie o primeiro fluxo de trabalho ou comece com o modelo padrão de escritório.
            </span>
            {canManage && (
              <button
                type="button"
                className="primary"
                disabled={busy}
                onClick={() =>
                  void perform(
                    () =>
                      api('/pipelines', {
                        method: 'POST',
                        body: JSON.stringify(DEFAULT_LEGAL_PIPELINE),
                      }),
                    'Fluxo jurídico padrão criado com 5 etapas.',
                  )
                }
              >
                Criar fluxo jurídico padrão
              </button>
            )}
          </div>
          <ListExamplePreview
            headline="Exemplos de fluxos que você pode configurar"
            caption="Cada fluxo organiza os cartões em colunas nas telas de Processos, CRM e Cobrança."
            guide={PIPELINE_GUIDE}
            items={PIPELINE_EXAMPLES}
          />
        </>
      )}
    </section>
  );
}
