export type GuidePoint = {
  label: string;
  text: string;
};

type BoardVariant = 'LEGAL' | 'COMMERCIAL' | 'COLLECTION';

type PreviewCard = {
  reference: string;
  title: string;
  client: string;
  lawyer: string;
  priority: 'Alta' | 'Média' | 'Urgente';
  priorityClass: string;
  nextAction: string;
};

type PreviewColumn = {
  name: string;
  color: string;
  cards: readonly PreviewCard[];
};

const BOARD_EXAMPLES: Readonly<
  Record<
    BoardVariant,
    {
      headline: string;
      caption: string;
      guide: readonly GuidePoint[];
      columns: readonly PreviewColumn[];
    }
  >
> = {
  LEGAL: {
    headline: 'Como fica o quadro de Processos na prática',
    caption:
      'Cada processo aparece como um cartão na sua etapa atual, com prioridade, responsável, próxima ação e linha do tempo.',
    guide: [
      {
        label: 'Para que serve',
        text: 'Centralizar o andamento jurídico do escritório por fases, sem perder prazos nem histórico.',
      },
      {
        label: 'Como usar',
        text: 'Crie um fluxo jurídico, cadastre o processo e mova o cartão entre colunas conforme o caso avança.',
      },
      {
        label: 'O que você acompanha',
        text: 'Responsável, prioridade, linha do tempo do processo, documentos vinculados e resumo para o cliente.',
      },
    ],
    columns: [
      {
        name: 'Triagem',
        color: '#4e7969',
        cards: [
          {
            reference: 'PROC-2026-001',
            title: 'Ação de cobrança contratual',
            client: 'Exemplo · João Pereira',
            lawyer: 'Dra. Ana Lima',
            priority: 'Alta',
            priorityClass: 'priority-high',
            nextAction: 'Conferir documentos enviados',
          },
        ],
      },
      {
        name: 'Em andamento',
        color: '#2d6a8e',
        cards: [
          {
            reference: 'PROC-2026-002',
            title: 'Revisão de contrato empresarial',
            client: 'Exemplo · Alfa Serviços Ltda.',
            lawyer: 'Dr. Gabriel Bandeira',
            priority: 'Média',
            priorityClass: 'priority-medium',
            nextAction: 'Protocolar manifestação · 15/12',
          },
        ],
      },
      {
        name: 'Audiência',
        color: '#9c6626',
        cards: [
          {
            reference: 'PROC-2026-003',
            title: 'Indenização por danos morais',
            client: 'Exemplo · Maria Souza',
            lawyer: 'Dr. Gabriel Bandeira',
            priority: 'Urgente',
            priorityClass: 'priority-urgent',
            nextAction: 'Audiência de conciliação · 18/12',
          },
        ],
      },
    ],
  },
  COMMERCIAL: {
    headline: 'Como fica o CRM jurídico e comercial na prática',
    caption:
      'Acompanhe novos contatos, propostas enviadas e converta oportunidades ganhas em processos jurídicos com 1 clique.',
    guide: [
      {
        label: 'Para que serve',
        text: 'Organizar interessados e propostas comerciais antes mesmo de virarem processo judicial ou contrato.',
      },
      {
        label: 'Como usar',
        text: 'Crie o funil comercial, registre cada lead como oportunidade e avance de contato até proposta aceita.',
      },
      {
        label: 'Diferencial',
        text: 'Quando o cliente fecha, converta o cartão direto para o quadro de Processos mantendo todo o histórico.',
      },
    ],
    columns: [
      {
        name: 'Novo contato',
        color: '#4e7969',
        cards: [
          {
            reference: 'LEAD-2026-014',
            title: 'Consulta trabalhista preventiva',
            client: 'Exemplo · Clínica Horizonte',
            lawyer: 'Equipe comercial',
            priority: 'Média',
            priorityClass: 'priority-medium',
            nextAction: 'Retornar ligação às 14h',
          },
        ],
      },
      {
        name: 'Proposta enviada',
        color: '#2d6a8e',
        cards: [
          {
            reference: 'LEAD-2026-015',
            title: 'Assessoria mensal societária',
            client: 'Exemplo · Construtora Norte',
            lawyer: 'Dr. Gabriel Bandeira',
            priority: 'Alta',
            priorityClass: 'priority-high',
            nextAction: 'Aguardar assinatura do contrato',
          },
        ],
      },
      {
        name: 'Pronto p/ jurídico',
        color: '#173f38',
        cards: [
          {
            reference: 'LEAD-2026-012',
            title: 'Defesa administrativa fiscal',
            client: 'Exemplo · Mercado Central',
            lawyer: 'Dr. Gabriel Bandeira',
            priority: 'Alta',
            priorityClass: 'priority-high',
            nextAction: 'Converter para fluxo jurídico',
          },
        ],
      },
    ],
  },
  COLLECTION: {
    headline: 'Como fica o quadro de Cobrança na prática',
    caption:
      'Separe negociações de inadimplência do contencioso e acompanhe cada acordo junto com a ficha financeira do cliente.',
    guide: [
      {
        label: 'Para que serve',
        text: 'Controlar cobranças em atraso e acordos de pagamento separados dos processos judiciais.',
      },
      {
        label: 'Como usar',
        text: 'Crie o fluxo de cobrança e acompanhe cada cliente do primeiro contato até a confirmação do acordo.',
      },
      {
        label: 'O que conecta',
        text: 'Trabalha junto com Recebíveis e a ficha do cliente, onde há cobrança rápida pelo WhatsApp.',
      },
    ],
    columns: [
      {
        name: 'Contato inicial',
        color: '#9c6626',
        cards: [
          {
            reference: 'COB-2026-004',
            title: 'Honorários em aberto · 2 parcelas',
            client: 'Exemplo · Carlos Mendes',
            lawyer: 'Financeiro',
            priority: 'Alta',
            priorityClass: 'priority-high',
            nextAction: 'Enviar lembrete pelo WhatsApp',
          },
        ],
      },
      {
        name: 'Em negociação',
        color: '#2d6a8e',
        cards: [
          {
            reference: 'COB-2026-005',
            title: 'Renegociação de saldo residual',
            client: 'Exemplo · Logística Sul',
            lawyer: 'Dr. Gabriel Bandeira',
            priority: 'Média',
            priorityClass: 'priority-medium',
            nextAction: 'Confirmar entrada até sexta-feira',
          },
        ],
      },
      {
        name: 'Acordo fechado',
        color: '#173f38',
        cards: [
          {
            reference: 'COB-2026-002',
            title: 'Parcelamento em 3x sem atraso',
            client: 'Exemplo · Beatriz Rocha',
            lawyer: 'Financeiro',
            priority: 'Média',
            priorityClass: 'priority-medium',
            nextAction: 'Acompanhar comprovante da 1ª parcela',
          },
        ],
      },
    ],
  },
};

function PreviewGuide({ guide }: { guide?: readonly GuidePoint[] }) {
  if (!guide?.length) return null;
  return (
    <dl className="example-preview__guide">
      {guide.map((point) => (
        <div key={point.label}>
          <dt>{point.label}</dt>
          <dd>{point.text}</dd>
        </div>
      ))}
    </dl>
  );
}

export function BoardExamplePreview({ variant }: { variant: BoardVariant }) {
  const example = BOARD_EXAMPLES[variant];
  return (
    <section className="example-preview" aria-label={`Exemplo ilustrativo: ${example.headline}`}>
      <div className="example-preview__header">
        <div>
          <span className="example-preview__pill">Guia + exemplo visual</span>
          <p className="example-preview__title">{example.headline}</p>
          <p>{example.caption}</p>
        </div>
        <small className="example-preview__hint">
          Apenas demonstração — some automaticamente assim que você criar seu primeiro fluxo ou
          registro real.
        </small>
      </div>
      <PreviewGuide guide={example.guide} />
      <div className="example-preview__board" aria-hidden="true">
        {example.columns.map((column) => (
          <div className="column example-preview__column" key={column.name}>
            <header>
              <i style={{ backgroundColor: column.color }} />
              {column.name}
              <span>{column.cards.length}</span>
            </header>
            {column.cards.map((card) => (
              <article className="kanban-card example-preview__card" key={card.reference}>
                <b>{card.reference}</b>
                <strong>{card.title}</strong>
                <small>{card.client}</small>
                <small>Responsável: {card.lawyer}</small>
                <div className="example-preview__meta">
                  <span className={`badge ${card.priorityClass}`}>{card.priority}</span>
                  <span>{card.nextAction}</span>
                </div>
                <span className="example-preview__chip">Ver acompanhamento · Mudar etapa</span>
              </article>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

export type PreviewItem = {
  eyebrow: string;
  title: string;
  meta: string;
  badge: string;
};

export function ListExamplePreview({
  headline,
  caption,
  guide,
  items,
}: {
  headline: string;
  caption: string;
  guide?: readonly GuidePoint[];
  items: readonly PreviewItem[];
}) {
  return (
    <section className="example-preview" aria-label={`Exemplo ilustrativo: ${headline}`}>
      <div className="example-preview__header">
        <div>
          <span className="example-preview__pill">Guia + exemplo visual</span>
          <p className="example-preview__title">{headline}</p>
          <p>{caption}</p>
        </div>
        <small className="example-preview__hint">
          Apenas demonstração — desaparece assim que você cadastrar o primeiro item real.
        </small>
      </div>
      <PreviewGuide guide={guide} />
      <div className="example-preview__list" aria-hidden="true">
        {items.map((item) => (
          <article className="example-preview__row" key={item.title}>
            <div className="example-preview__row-copy">
              <small>{item.eyebrow}</small>
              <strong>{item.title}</strong>
              <span>{item.meta}</span>
            </div>
            <span className="badge">{item.badge}</span>
          </article>
        ))}
      </div>
    </section>
  );
}
