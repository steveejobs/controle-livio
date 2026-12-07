'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { NavIcon } from './nav-icons';

export type TourStep = {
  id: string;
  moduleId?: string;
  category: string;
  title: string;
  summary: string;
  highlights: readonly string[];
  tip: string;
};

const TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'portal',
    moduleId: 'portal',
    category: 'Portal do cliente',
    title: 'Sua área exclusiva de acompanhamento',
    summary:
      'Aqui você acompanha somente seus processos publicados, documentos compartilhados e mensagens diretas com o escritório.',
    highlights: [
      'Leia atualizações do escritório e responda diretamente na conversa protegida.',
      'Baixe documentos liberados para você com links temporários seguros.',
      'Envie comprovantes de pagamento para conferência da equipe.',
    ],
    tip: 'Seus dados e documentos ficam protegidos e isolados — apenas você e a equipe autorizada têm acesso.',
  },
  {
    id: 'dashboard',
    moduleId: 'dashboard',
    category: 'Principal',
    title: 'Visão geral do escritório',
    summary:
      'Um painel rápido para enxergar o pulso do dia: clientes ativos, processos em andamento, tarefas abertas e financeiro por moeda.',
    highlights: [
      'Acompanhe indicadores consolidados logo ao entrar, com separação automática entre BRL e USD.',
      'Identifique parcelas em atraso e próximas ações sem precisar abrir várias telas.',
      'Use a Busca global no topo a qualquer momento para saltar direto para um cliente ou processo.',
    ],
    tip: 'Comece o dia pela Visão geral e depois confira o sininho de Notificações.',
  },
  {
    id: 'clients',
    moduleId: 'clients',
    category: 'Principal',
    title: 'Clientes e leitura de documento (OCR)',
    summary:
      'Centralize cadastros PF e PJ, contatos, foto, histórico completo, documentos gerados e cobrança manual via WhatsApp.',
    highlights: [
      'Cadastre com leitura automática (OCR) de RG, CNH ou CPF direto no navegador, sempre com revisão antes de salvar.',
      'Abra a ficha completa para ver processos, contratos, recebíveis, notas internas e arquivos em um só lugar.',
      'Use os botões de WhatsApp na ficha para solicitar dados cadastrais ou cobrar valores em aberto.',
    ],
    tip: 'A busca dentro de Clientes pesquisa em todo o servidor, mesmo quando há várias páginas cadastradas.',
  },
  {
    id: 'matters',
    moduleId: 'matters',
    category: 'Principal',
    title: 'Processos e linha do tempo',
    summary:
      'Organize processos por referência, número CNJ, cliente, prioridade, partes envolvidas e histórico cronológico.',
    highlights: [
      'Acompanhe o andamento na linha do tempo de cada processo e registre novas movimentações.',
      'Vincule partes, responsável e etapas do fluxo jurídico em uma única ação.',
      'Arquive ou reabra processos mantendo todo o histórico preservado.',
    ],
    tip: 'Processos marcados como sigilosos ficam automaticamente ocultos no Portal do cliente.',
  },
  {
    id: 'legal',
    moduleId: 'legal',
    category: 'Operação',
    title: 'CRM jurídico e comercial',
    summary:
      'Controle oportunidades comerciais e atendimentos jurídicos por etapas visuais até a conversão em processo ativo.',
    highlights: [
      'Mova oportunidades entre etapas do funil e registre a próxima ação com data.',
      'Converta leads aprovados diretamente para o fluxo jurídico sem redigitar dados.',
      'Registre motivo de perda quando uma oportunidade não avançar para manter histórico limpo.',
    ],
    tip: 'As etapas deste quadro podem ser personalizadas pelo Administrador em Pipelines.',
  },
  {
    id: 'collection',
    moduleId: 'collection',
    category: 'Operação',
    title: 'Cobrança estruturada',
    summary:
      'Acompanhe negociações de valores em aberto em um quadro dedicado, separado do contencioso e do comercial.',
    highlights: [
      'Visualize o objetivo de cobrança e o próximo passo de cada negociação.',
      'Mantenha histórico de tratativas alinhado com a ficha financeira do cliente.',
      'Combine com os alertas de vencimento para não perder retornos combinados.',
    ],
    tip: 'Use a busca global para alternar rapidamente entre a negociação de cobrança e a ficha do cliente.',
  },
  {
    id: 'documents',
    moduleId: 'documents',
    category: 'Operação',
    title: 'Documentos, modelos e assinatura',
    summary:
      'Envie arquivos com varredura antivírus automática, gere contratos/procurações em DOCX e PDF e colete assinatura por link.',
    highlights: [
      'Emita Contrato de honorários, Procuração e Hipossuficiência preenchidos com os dados do cliente e do escritório.',
      'Envie um link de assinatura para o cliente assinar pelo celular ou computador — a cópia original permanece intacta.',
      'Consulte o histórico de versões e defina o que fica interno ou visível no Portal.',
    ],
    tip: 'Administradores podem personalizar os textos padrão dos modelos e os dados do escritório nesta mesma área.',
  },
  {
    id: 'tasks',
    moduleId: 'tasks',
    category: 'Operação',
    title: 'Tarefas, prazos e comentários',
    summary:
      'Delegue tarefas para a equipe com prazo, prioridade, lembretes internos e comentários registrados.',
    highlights: [
      'Filtre rapidamente por status, prioridade ou responsável para focar no que vence hoje.',
      'Conclua tarefas e registre observações para que toda a equipe acompanhe o histórico.',
      'Configure lembretes que geram notificação automática quando o horário chegar.',
    ],
    tip: 'Se a lista aparecer vazia por causa de um filtro ativo, use o botão de limpar filtros com um clique.',
  },
  {
    id: 'calendar',
    moduleId: 'calendar',
    category: 'Operação',
    title: 'Agenda e compromissos recorrentes',
    summary:
      'Organize audiências, reuniões e prazos com suporte a recorrência, pausa, fuso horário e lembretes automáticos.',
    highlights: [
      'Filtre compromissos por período para planejar a semana ou o mês do escritório.',
      'Crie eventos recorrentes e edite apenas uma ocorrência ou toda a série futura.',
      'Audiências disparam lembretes automáticos para ninguém perder horário.',
    ],
    tip: 'Os horários respeitam o fuso configurado para o escritório.',
  },
  {
    id: 'notifications',
    moduleId: 'notifications',
    category: 'Operação',
    title: 'Notificações e alertas no navegador',
    summary:
      'Central de avisos internos (financeiro, tarefas, audiências e acessos) com opção de receber alertas Push no PC ou celular.',
    highlights: [
      'Ative os alertas neste navegador para ser avisado mesmo quando o sistema não estiver aberto.',
      'Instale o Little Bird como aplicativo (PWA) no celular ou computador pelo botão no menu.',
      'Marque avisos como lidos para manter sua caixa de entrada sempre organizada.',
    ],
    tip: 'As notificações Push mostram títulos discretos — dados sensíveis só aparecem depois do login.',
  },
  {
    id: 'contracts',
    moduleId: 'contracts',
    category: 'Financeiro',
    title: 'Contratos de honorários',
    summary:
      'Registre honorários fixos, parcelamentos e serviços jurídicos vinculados ao cliente e ao processo.',
    highlights: [
      'Crie contratos com geração de parcelas precisas em Decimal (sem erros de centavos).',
      'Acompanhe contratos vigentes, futuros ou encerrados com filtros rápidos.',
      'Gerencie o catálogo de serviços do escritório para padronizar cobranças.',
    ],
    tip: 'Cada contrato alimenta automaticamente os recebíveis e os relatórios financeiros.',
  },
  {
    id: 'finance',
    moduleId: 'finance',
    category: 'Financeiro',
    title: 'Recebíveis, pagamentos, comprovantes e despesas',
    summary:
      'Controle baixas parciais ou totais, leitura de comprovantes, renegociações, despesas e aprovações de segurança.',
    highlights: [
      'Envie comprovantes de pagamento com leitura assistida de valor, data e código Pix/E2E.',
      'Estornos e alterações de pagamento confirmado exigem aprovação do Administrador com auditoria completa.',
      'Renegocie parcelas vencidas e acompanhe despesas do escritório com fluxo de aprovação.',
    ],
    tip: 'Perfis restritos como Secretaria não veem pagamentos nem despesas — a trava é garantida no servidor.',
  },
  {
    id: 'reports',
    moduleId: 'reports',
    category: 'Financeiro',
    title: 'Relatórios gerenciais',
    summary:
      'Consulte saldos por período, parcelas pagas parcialmente, contratos vigentes e exporte em CSV quando autorizado.',
    highlights: [
      'Filtre por intervalo de datas com validação automática e separação por moeda.',
      'Identifique rapidamente valores residuais em parcelas pagas parcialmente.',
      'Somente Administradores podem exportar arquivos CSV, preservando o sigilo dos dados.',
    ],
    tip: 'Use os relatórios no fechamento semanal ou mensal para conferir o caixa previsto x realizado.',
  },
  {
    id: 'admin',
    moduleId: 'admin',
    category: 'Administração',
    title: 'Usuários, permissões e alertas de acesso',
    summary:
      'Convide sua equipe por link, defina exatamente o que cada pessoa pode acessar e programe resumos de login por horário.',
    highlights: [
      'Convide Secretaria, Advogado, Financeiro, Cliente ou crie perfis personalizados sob medida.',
      'Suspenda um usuário e derrube imediatamente qualquer sessão aberta dele.',
      'Ative os Alertas de acesso (até 5 horários por dia) para saber exatamente quem entrou no sistema.',
    ],
    tip: 'Ao convidar por Link, você copia o endereço na hora e envia pelo WhatsApp — não depende de e-mail.',
  },
  {
    id: 'pipelines',
    moduleId: 'pipelines',
    category: 'Administração',
    title: 'Pipelines e etapas do fluxo',
    summary:
      'Personalize os quadros Comercial, Jurídico e Cobrança criando, ordenando ou desativando etapas conforme a rotina do escritório.',
    highlights: [
      'Defina quais etapas representam conclusão ou encerramento de um caso.',
      'Desative etapas antigas sem perder o histórico dos processos que passaram por elas.',
      'Reative ou ajuste a ordem das etapas sempre que o fluxo do escritório evoluir.',
    ],
    tip: 'Etapas inativas ficam ocultas do quadro diário, mas continuam visíveis aqui para gestão.',
  },
  {
    id: 'audit',
    moduleId: 'audit',
    category: 'Administração',
    title: 'Atividades e auditoria do escritório',
    summary:
      'Visibilidade total e exclusiva para o Administrador: acompanhe logins, telas visitadas, fichas abertas e alterações feitas pela equipe.',
    highlights: [
      'Filtre por categoria, usuário ou período para localizar qualquer evento rapidamente.',
      'Veja quais campos foram alterados e por quem, com registro imutável de data e hora.',
      'Monitore acessos da equipe com segurança e transparência.',
    ],
    tip: 'Combine esta tela com os Alertas de acesso por horário para ter controle total mesmo longe do computador.',
  },
];

export function buildTourSteps(visibleModules: readonly string[]): TourStep[] {
  const allowed = new Set(visibleModules);
  return TOUR_STEPS.filter((step) => !step.moduleId || allowed.has(step.moduleId));
}

export function tourStorageKey(userId: string) {
  return `livio.tour.v1.${userId}`;
}

function saveTourState(userId: string, state: { seen: boolean; completed?: boolean }) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(tourStorageKey(userId), JSON.stringify(state));
  } catch {
    // Ignore storage restrictions
  }
}

export function ProductTour({
  userId,
  initialMode,
  visibleModules,
  onOpenModule,
  onClose,
}: {
  userId: string;
  initialMode: 'welcome' | 'guided';
  visibleModules: readonly string[];
  onOpenModule: (moduleId: string) => void;
  onClose: () => void;
}) {
  const steps = useMemo(() => buildTourSteps(visibleModules), [visibleModules]);
  const [mode, setMode] = useState<'welcome' | 'guided'>(initialMode);
  const [index, setIndex] = useState(0);
  const [showTopics, setShowTopics] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const safeIndex = Math.min(index, Math.max(steps.length - 1, 0));
  const step = steps[safeIndex];

  useEffect(() => {
    setMode(initialMode);
    if (initialMode === 'guided') {
      setIndex(0);
      setShowTopics(false);
    }
  }, [initialMode]);

  useEffect(() => {
    if (mode === 'guided') panelRef.current?.focus();
  }, [mode]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        saveTourState(userId, { seen: true });
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [userId, onClose]);

  useEffect(() => {
    if (mode !== 'guided' || !step?.moduleId) return;
    onOpenModule(step.moduleId);
  }, [mode, step, onOpenModule]);

  if (!steps.length || !step) return null;

  const dismiss = () => {
    saveTourState(userId, { seen: true });
    onClose();
  };

  const finish = () => {
    saveTourState(userId, { seen: true, completed: true });
    onClose();
  };

  if (mode === 'welcome') {
    return (
      <aside className="tour-welcome" aria-label="Boas-vindas ao tour guiado">
        <div className="tour-welcome__content">
          <span className="tour-welcome__icon" aria-hidden="true">
            <NavIcon id="tour" />
          </span>
          <div className="tour-welcome__copy">
            <strong>Primeira vez no Little Bird?</strong>
            <p>
              Faça um tour interativo de {steps.length} passos pelas áreas do seu perfil — você pode
              explorar no seu ritmo.
            </p>
          </div>
        </div>
        <div className="tour-welcome__actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              saveTourState(userId, { seen: true });
              setIndex(0);
              setMode('guided');
            }}
          >
            Começar tour
          </button>
          <button type="button" className="secondary" onClick={dismiss}>
            Agora não
          </button>
        </div>
      </aside>
    );
  }

  const isFirst = safeIndex === 0;
  const isLast = safeIndex === steps.length - 1;
  const progress = Math.round(((safeIndex + 1) / steps.length) * 100);

  return (
    <section
      ref={panelRef}
      tabIndex={-1}
      className="tour-panel"
      aria-label="Tour guiado do sistema"
      aria-describedby="tour-step-summary"
    >
      <div className="tour-panel__header">
        <div className="tour-panel__meta">
          <span className="tour-panel__badge">
            <NavIcon id={step.moduleId ?? 'tour'} />
            {step.category}
          </span>
          <span className="tour-panel__counter">
            Passo {safeIndex + 1} de {steps.length}
          </span>
        </div>
        <button
          type="button"
          className="tour-panel__close"
          aria-label="Fechar tour guiado"
          onClick={dismiss}
        >
          ×
        </button>
      </div>

      <div
        className="tour-panel__progress"
        role="progressbar"
        aria-label="Progresso do tour"
        aria-valuemin={1}
        aria-valuemax={steps.length}
        aria-valuenow={safeIndex + 1}
      >
        <span style={{ width: `${progress}%` }} />
      </div>

      <div className="tour-panel__body" tabIndex={0}>
        <h2>{step.title}</h2>
        <p id="tour-step-summary" className="tour-panel__summary">
          {step.summary}
        </p>

        <ul className="tour-panel__list">
          {step.highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <p className="tour-panel__tip">
          <strong>Dica:</strong> {step.tip}
        </p>

        {showTopics && (
          <div className="tour-panel__topics" aria-label="Tópicos do tour">
            {steps.map((item, itemIndex) => (
              <button
                key={item.id}
                type="button"
                className={
                  itemIndex === safeIndex
                    ? 'tour-panel__topic tour-panel__topic--active'
                    : 'tour-panel__topic'
                }
                aria-current={itemIndex === safeIndex ? 'step' : undefined}
                onClick={() => {
                  setIndex(itemIndex);
                  setShowTopics(false);
                }}
              >
                <NavIcon id={item.moduleId ?? 'tour'} />
                <span>
                  {itemIndex + 1}. {item.title}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="tour-panel__footer">
        <button
          type="button"
          className="tour-panel__topics-toggle"
          aria-expanded={showTopics}
          onClick={() => setShowTopics((current) => !current)}
        >
          {showTopics ? 'Ocultar tópicos' : 'Ver tópicos'}
        </button>
        <div className="tour-panel__actions">
          {!isFirst && (
            <button
              type="button"
              className="secondary"
              onClick={() => setIndex((current) => Math.max(0, current - 1))}
            >
              Anterior
            </button>
          )}
          {isLast ? (
            <button type="button" className="primary" onClick={finish}>
              Concluir tour
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              onClick={() => setIndex((current) => Math.min(steps.length - 1, current + 1))}
            >
              Próximo
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
