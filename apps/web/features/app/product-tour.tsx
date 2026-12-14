'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NavIcon } from './nav-icons';

export type TourStep = {
  id: string;
  moduleId?: string;
  adminOnly?: boolean;
  requiresAnyModule?: readonly string[];
  category: string;
  title: string;
  focusLabel: string;
  targetSelectors: readonly string[];
  summary: string;
  actions: readonly { label: string; detail: string }[];
  tip: string;
};

type SpotlightBox = {
  top: number;
  left: number;
  width: number;
  height: number;
};

const TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'portal',
    moduleId: 'portal',
    category: 'Portal do cliente',
    title: 'Sua área exclusiva de acompanhamento',
    focusLabel: 'Mensagens e documentos liberados',
    targetSelectors: ['.main > section .surface', '.main > section .page-title'],
    summary:
      'Aqui você acompanha somente seus processos publicados, documentos compartilhados e mensagens diretas com o escritório.',
    actions: [
      {
        label: 'Responder na hora',
        detail: 'Use o campo "Responder ao escritório" e clique em "Enviar mensagem".',
      },
      {
        label: 'Baixar arquivos',
        detail: 'Clique sobre o documento liberado para abrir o link temporário seguro.',
      },
      {
        label: 'Acompanhar com sigilo',
        detail: 'Apenas itens liberados para o seu vínculo aparecem nesta área.',
      },
    ],
    tip: 'Seus dados ficam totalmente isolados — só você e a equipe autorizada têm acesso.',
  },
  {
    id: 'search',
    requiresAnyModule: ['clients', 'matters'],
    category: 'Atalho rápido',
    title: 'Busca global no topo',
    focusLabel: 'Barra de busca global',
    targetSelectors: ['.global-search', '.app-header'],
    summary:
      'Encontre qualquer cliente ou processo sem precisar navegar pelo menu lateral — funciona de qualquer tela.',
    actions: [
      {
        label: 'Pesquisar direto',
        detail: 'Digite nome, CPF/CNPJ ou número do processo no campo destacado acima.',
      },
      {
        label: 'Abrir com 1 clique',
        detail: 'Selecione o resultado na lista (ou use as setas e Enter) para ir direto à ficha.',
      },
      {
        label: 'Trocar rápido',
        detail: 'Mesmo dentro de Clientes ou Processos, a busca abre imediatamente outro registro.',
      },
    ],
    tip: 'É o jeito mais rápido de atender uma ligação ou conferir um processo em segundos.',
  },
  {
    id: 'dashboard',
    moduleId: 'dashboard',
    category: 'Principal',
    title: 'Visão geral do escritório',
    focusLabel: 'Indicadores e gráficos do painel',
    targetSelectors: ['.metrics', '.main > section .surface', '.main > section .page-title'],
    summary:
      'Enxergue o resumo do dia em um só lugar: clientes ativos, processos, tarefas abertas e financeiro separado por moeda (BRL e USD).',
    actions: [
      {
        label: 'Trocar período',
        detail: 'Alterne a janela de meses para visualizar a previsão de recebíveis no gráfico.',
      },
      {
        label: 'Ir direto à ação',
        detail: 'Clique nos cartões de indicador ou atalhos para abrir a tela correspondente.',
      },
      {
        label: 'Conferir atrasos',
        detail: 'Parcelas vencidas e tarefas em aberto ficam em destaque logo na entrada.',
      },
    ],
    tip: 'Comece o dia pela Visão geral e depois confira o menu Notificações.',
  },
  {
    id: 'clients',
    moduleId: 'clients',
    category: 'Principal',
    title: 'Clientes: cadastrar, ler documento e editar na ficha',
    focusLabel: 'Botão "Novo cliente" e lista de clientes',
    targetSelectors: [
      '.main > section .page-title .primary',
      '.main > section .table-wrap',
      '.main > section .page-title',
    ],
    summary:
      'Cadastre PF ou PJ com leitura automática de RG, CNH ou CPF e concentre toda a vida do cliente em uma ficha editável.',
    actions: [
      {
        label: 'Cadastrar com OCR',
        detail:
          'Clique em "Novo cliente" para preencher manualmente ou enviar foto de RG/CNH/CPF com revisão antes de salvar.',
      },
      {
        label: 'Editar na tela',
        detail:
          'Clique no nome de qualquer cliente na lista para abrir a ficha completa e editar cadastro, foto, contatos e notas.',
      },
      {
        label: 'WhatsApp em 1 clique',
        detail:
          'Dentro da ficha, use "Solicitar dados cadastrais" ou "Cobrar pelo WhatsApp" com a mensagem pronta.',
      },
    ],
    tip: 'A busca dentro de Clientes pesquisa em todo o servidor, mesmo quando há várias páginas.',
  },
  {
    id: 'matters',
    moduleId: 'matters',
    category: 'Principal',
    title: 'Processos: editar dados, partes e linha do tempo',
    focusLabel: 'Ação principal de Processos',
    targetSelectors: [
      '.main > section .page-title .primary',
      '.main > section .table-wrap',
      '.main > section .page-title',
    ],
    summary:
      'Controle processos por referência, número CNJ, prioridade, responsável, partes envolvidas e histórico cronológico.',
    actions: [
      {
        label: 'Criar e editar',
        detail:
          'Use o botão destacado para abrir um novo processo; na lista, clique para editar status, prioridade ou etapa.',
      },
      {
        label: 'Linha do tempo e partes',
        detail:
          'Abra a linha do tempo do processo para registrar movimentações e consultar ou incluir partes vinculadas.',
      },
      {
        label: 'Arquivar com segurança',
        detail: 'Arquive ou reabra casos mantendo todo o histórico preservado.',
      },
    ],
    tip: 'Processos marcados como sigilosos ficam ocultos automaticamente no Portal do cliente.',
  },
  {
    id: 'legal',
    moduleId: 'legal',
    category: 'Operação',
    title: 'CRM jurídico e comercial',
    focusLabel: 'Quadro e criação de oportunidades',
    targetSelectors: ['.main > section .page-title .primary', '.main > section .page-title'],
    summary:
      'Acompanhe leads e atendimentos por etapas visuais até virarem processos ativos sem redigitar informações.',
    actions: [
      {
        label: 'Mover etapa na tela',
        detail: 'Atualize a etapa e a próxima ação com data diretamente no cartão/registro.',
      },
      {
        label: 'Converter em processo',
        detail: 'Converta oportunidades ganhas para o fluxo jurídico preservando o cliente.',
      },
      {
        label: 'Registrar perda',
        detail: 'Informe o motivo quando um lead não avançar para manter histórico gerencial.',
      },
    ],
    tip: 'O Administrador pode criar, reordenar ou desativar etapas deste funil em Pipelines.',
  },
  {
    id: 'collection',
    moduleId: 'collection',
    category: 'Operação',
    title: 'Cobrança estruturada',
    focusLabel: 'Quadro de cobrança',
    targetSelectors: ['.main > section .page-title .primary', '.main > section .page-title'],
    summary:
      'Acompanhe negociações de valores em aberto em um fluxo dedicado, separado dos processos comuns.',
    actions: [
      {
        label: 'Registrar tratativa',
        detail: 'Anote objetivo da cobrança, próxima ação e data combinada com o cliente.',
      },
      {
        label: 'Avançar etapa',
        detail: 'Atualize a situação na tela conforme o acordo evolui.',
      },
      {
        label: 'Cruzar com a ficha',
        detail: 'Use a busca global para alternar entre a cobrança e os recebíveis do cliente.',
      },
    ],
    tip: 'Combine a Cobrança com o botão de WhatsApp na ficha do cliente para agilizar retornos.',
  },
  {
    id: 'documents',
    moduleId: 'documents',
    category: 'Operação',
    title: 'Documentos: envio seguro, modelos e assinatura',
    focusLabel: 'Envio de documento e acervo',
    targetSelectors: ['.main > section .page-title .primary', '.main > section .page-title'],
    summary:
      'Envie arquivos com antivírus automático, gere documentos em DOCX/PDF e envie link de assinatura eletrônica.',
    actions: [
      {
        label: 'Enviar e versionar',
        detail:
          'Clique no botão destacado para subir PDF/DOCX/imagem (todo arquivo passa por varredura antes de salvar).',
      },
      {
        label: 'Editar modelos do escritório',
        detail:
          'Administradores podem personalizar os textos padrão de Contrato, Procuração e Hipossuficiência nesta tela.',
      },
      {
        label: 'Coletar assinatura',
        detail:
          'Gere um link de assinatura para o cliente assinar no celular — a versão original permanece intacta.',
      },
    ],
    tip: 'Você escolhe em cada documento se ele fica Interno (só equipe) ou Visível no Portal.',
  },
  {
    id: 'tasks',
    moduleId: 'tasks',
    category: 'Operação',
    title: 'Tarefas: delegar, filtrar e comentar',
    focusLabel: 'Botão de nova tarefa e filtros',
    targetSelectors: [
      '.main > section .page-title .primary',
      '.main > section .filters',
      '.main > section .page-title',
    ],
    summary:
      'Distribua tarefas com prazo, prioridade, responsável, lembretes internos e comentários da equipe.',
    actions: [
      {
        label: 'Criar e editar',
        detail:
          'Clique no botão destacado para criar uma tarefa; na lista, altere status, conclua ou adicione comentários.',
      },
      {
        label: 'Filtrar com precisão',
        detail: 'Filtre por status, prioridade ou responsável para enxergar só o que precisa hoje.',
      },
      {
        label: 'Programar lembrete',
        detail: 'Adicione um lembrete para receber notificação automática na hora marcada.',
      },
    ],
    tip: 'Se a lista ficar vazia por filtro ativo, use o botão de limpar filtros com 1 clique.',
  },
  {
    id: 'calendar',
    moduleId: 'calendar',
    category: 'Operação',
    title: 'Agenda: audiências, prazos e recorrências',
    focusLabel: 'Botão "Novo compromisso" e agenda',
    targetSelectors: ['.main > section .page-title .primary', '.main > section .page-title'],
    summary:
      'Organize audiências, reuniões e compromissos recorrentes com fuso do escritório e alertas automáticos.',
    actions: [
      {
        label: 'Agendar e editar',
        detail:
          'Clique no botão destacado para criar; clique em um compromisso existente para ajustar horário ou estado.',
      },
      {
        label: 'Configurar recorrência',
        detail: 'Repita compromissos periodicamente e escolha alterar só uma data ou toda a série.',
      },
      {
        label: 'Filtrar período',
        detail: 'Use o filtro de datas para revisar rapidamente a semana ou o mês.',
      },
    ],
    tip: 'Audiências cadastradas disparam lembretes automáticos antes do horário marcado.',
  },
  {
    id: 'notifications',
    moduleId: 'notifications',
    category: 'Operação',
    title: 'Notificações e alertas no celular/PC',
    focusLabel: 'Configuração de alertas no navegador',
    targetSelectors: ['.main > section .surface', '.main > section .page-title'],
    summary:
      'Central de avisos do sistema (financeiro, tarefas, audiências e acessos) com suporte a notificações Push.',
    actions: [
      {
        label: 'Ativar Push',
        detail:
          'No bloco destacado, clique para ativar notificações neste navegador/celular e ser avisado mesmo fora da tela.',
      },
      {
        label: 'Abrir o item direto',
        detail:
          'Clique sobre uma notificação para marcar como lida e ir direto ao cliente ou módulo.',
      },
      {
        label: 'Atualizar sob demanda',
        detail: 'Use "Atualizar alertas" no topo sempre que quiser sincronizar pendências na hora.',
      },
    ],
    tip: 'As notificações Push usam títulos discretos — os detalhes só aparecem após autenticação.',
  },
  {
    id: 'contracts',
    moduleId: 'contracts',
    category: 'Financeiro',
    title: 'Contratos de honorários e serviços',
    focusLabel: 'Criação de contrato de honorários',
    targetSelectors: ['.main > section .page-title .primary', '.main > section .page-title'],
    summary:
      'Cadastre contratos vinculados a clientes e processos, com geração automática de parcelas em precisão exata.',
    actions: [
      {
        label: 'Novo contrato',
        detail: 'Clique no botão destacado para definir valor, moeda, parcelas e vencimentos.',
      },
      {
        label: 'Catálogo de serviços',
        detail: 'Cadastre os serviços do escritório para agilizar novos contratos.',
      },
      {
        label: 'Filtrar contratos',
        detail: 'Consulte por cliente ou estado (vigente, rascunho, encerrado).',
      },
    ],
    tip: 'As parcelas geradas aqui já alimentam Recebíveis, Visão geral e Relatórios.',
  },
  {
    id: 'finance',
    moduleId: 'finance',
    category: 'Financeiro',
    title: 'Recebíveis, comprovantes, aprovações e despesas',
    focusLabel: 'Painel financeiro operacional',
    targetSelectors: ['.main > section .surface', '.main > section .page-title'],
    summary:
      'Registre baixas parciais ou totais, confira comprovantes com leitura automática, renegocie parcelas e controle despesas.',
    actions: [
      {
        label: 'Baixar com comprovante',
        detail:
          'Anexe o comprovante para extrair valor, data e código Pix/E2E e confirmar a baixa.',
      },
      {
        label: 'Trava de segurança',
        detail:
          'Correções ou estornos de pagamento confirmado passam pela fila de aprovação do Administrador.',
      },
      {
        label: 'Despesas e renegociação',
        detail: 'Lance despesas com aprovação e renegocie parcelas vencidas na mesma tela.',
      },
    ],
    tip: 'Perfis como Secretaria não conseguem acessar pagamentos nem despesas (bloqueio no servidor).',
  },
  {
    id: 'reports',
    moduleId: 'reports',
    category: 'Financeiro',
    title: 'Relatórios gerenciais',
    focusLabel: 'Filtros de período e relatórios',
    targetSelectors: ['.main > section .filters', '.main > section .page-title'],
    summary:
      'Acompanhe saldos por período, parcelas parcialmente pagas e contratos vigentes separados por moeda.',
    actions: [
      {
        label: 'Filtrar datas',
        detail: 'Escolha data inicial e final nos filtros destacados para atualizar os totais.',
      },
      {
        label: 'Conferir parciais',
        detail: 'Veja exatamente o saldo residual de cada parcela paga parcialmente.',
      },
      {
        label: 'Exportar CSV',
        detail: 'Somente Administradores podem exportar planilhas CSV com auditoria.',
      },
    ],
    tip: 'Ideal para o fechamento semanal ou mensal do escritório.',
  },
  {
    id: 'admin',
    moduleId: 'admin',
    category: 'Administração',
    title: 'Equipe, convite por link e edição de perfis',
    focusLabel: 'Tabela "Usuários cadastrados"',
    targetSelectors: ['[aria-label="Usuários cadastrados"]', '.main > section .page-title'],
    summary:
      'Convide sua equipe sem depender de e-mail, ajuste permissões na hora e suspenda sessões imediatamente.',
    actions: [
      {
        label: 'Convidar por Link',
        detail:
          'No formulário do topo, escolha o papel (ex.: Secretaria), selecione "Link" e envie pelo WhatsApp.',
      },
      {
        label: 'Editar na tabela',
        detail:
          'Na tabela destacada, use "Alterar perfis", "Redefinir senha" ou "Suspender" (derruba o acesso na hora).',
      },
      {
        label: 'Criar perfil sob medida',
        detail: 'Abaixo da tabela, crie perfis personalizados marcando só as permissões desejadas.',
      },
    ],
    tip: 'Você não precisa usar todos os perfis — pode operar só com Administrador e Secretaria.',
  },
  {
    id: 'admin-alerts',
    moduleId: 'admin',
    adminOnly: true,
    category: 'Monitoramento',
    title: 'Resumo automático de acessos por horário',
    focusLabel: 'Formulário "Resumo de acessos"',
    targetSelectors: ['[aria-label="Resumo de acessos"]', '.main > section form'],
    summary:
      'Programe até 5 horários por dia para o dono do escritório ser avisado automaticamente de quem entrou no sistema.',
    actions: [
      {
        label: 'Ativar e escolher horários',
        detail:
          'No bloco destacado, marque "Receber resumo automático de acessos" e clique em "Adicionar horário".',
      },
      {
        label: 'Salvar configuração',
        detail:
          'Clique em "Salvar horários" — o fuso horário do escritório é aplicado automaticamente.',
      },
      {
        label: 'Somente para o dono',
        detail:
          'Apenas Administradores recebem o aviso (in-app e Push); Secretaria e demais perfis não veem.',
      },
    ],
    tip: 'Depois de salvar aqui, ative as notificações do navegador em Notificações para receber no celular.',
  },
  {
    id: 'pipelines',
    moduleId: 'pipelines',
    category: 'Administração',
    title: 'Pipelines e etapas personalizáveis',
    focusLabel: 'Gestão de etapas de Pipelines',
    targetSelectors: ['.main > section .page-title .primary', '.main > section .page-title'],
    summary:
      'Adapte os quadros Comercial, Jurídico e Cobrança exatamente ao fluxo de trabalho do seu escritório.',
    actions: [
      {
        label: 'Criar e ordenar',
        detail: 'Adicione novas etapas e marque quais representam encerramento de caso.',
      },
      {
        label: 'Desativar sem perder histórico',
        detail:
          'Etapas desativadas saem do quadro diário, mas preservam o histórico dos processos.',
      },
      {
        label: 'Reativar quando quiser',
        detail: 'Etapas inativas continuam visíveis nesta tela para reativação em 1 clique.',
      },
    ],
    tip: 'Ajuste os nomes das etapas para refletir o vocabulário da sua equipe.',
  },
  {
    id: 'audit',
    moduleId: 'audit',
    adminOnly: true,
    category: 'Monitoramento',
    title: 'Atividades e auditoria completa',
    focusLabel: 'Filtros da trilha de atividades',
    targetSelectors: ['.main > section form', '.main > section .page-title'],
    summary:
      'Controle total exclusivo do Administrador: veja logins, telas visitadas, fichas abertas e quem editou cada dado.',
    actions: [
      {
        label: 'Filtrar eventos',
        detail: 'Nos filtros destacados, busque por categoria, usuário ou intervalo de datas.',
      },
      {
        label: 'Auditar alterações',
        detail: 'Confira exatamente qual campo foi editado, por quem e em que horário.',
      },
      {
        label: 'Acompanhar acessos',
        detail: 'Veja o histórico imutável de entradas da equipe no escritório.',
      },
    ],
    tip: 'Junto com o Resumo de acessos por horário, dá tranquilidade total sobre o uso diário.',
  },
];

export function buildTourSteps(
  visibleModules: readonly string[],
  isAdministrator = false,
): TourStep[] {
  const allowed = new Set(visibleModules);
  return TOUR_STEPS.filter((step) => {
    if (step.adminOnly && !isAdministrator) return false;
    if (step.moduleId && !allowed.has(step.moduleId)) return false;
    if (step.requiresAnyModule && !step.requiresAnyModule.some((id) => allowed.has(id))) {
      return false;
    }
    return true;
  });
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

function findTargetElement(selectors: readonly string[]): HTMLElement | null {
  for (const selector of selectors) {
    const candidate = document.querySelector<HTMLElement>(selector);
    if (!candidate) continue;
    const rect = candidate.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return candidate;
  }
  return null;
}

function measureSpotlight(element: HTMLElement): SpotlightBox {
  const rect = element.getBoundingClientRect();
  const pad = 6;
  const maxWidth = Math.max(0, window.innerWidth - 16);
  const left = Math.max(8, Math.min(rect.left - pad, window.innerWidth - 24));
  const width = Math.min(rect.width + pad * 2, maxWidth - left + 8);
  const top = Math.max(8, rect.top - pad);
  const height = Math.min(rect.height + pad * 2, Math.max(40, window.innerHeight - top - 8));
  return { top, left, width: Math.max(24, width), height };
}

export function ProductTour({
  userId,
  initialMode,
  visibleModules,
  isAdministrator,
  onOpenModule,
  onClose,
}: {
  userId: string;
  initialMode: 'welcome' | 'guided';
  visibleModules: readonly string[];
  isAdministrator: boolean;
  onOpenModule: (moduleId: string) => void;
  onClose: () => void;
}) {
  const steps = useMemo(
    () => buildTourSteps(visibleModules, isAdministrator),
    [visibleModules, isAdministrator],
  );
  const [mode, setMode] = useState<'welcome' | 'guided'>(initialMode);
  const [index, setIndex] = useState(0);
  const [minimized, setMinimized] = useState(false);
  const [showTopics, setShowTopics] = useState(false);
  const [spotlight, setSpotlight] = useState<SpotlightBox | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const targetRef = useRef<HTMLElement | null>(null);
  const safeIndex = Math.min(index, Math.max(steps.length - 1, 0));
  const step = steps[safeIndex];

  useEffect(() => {
    setMode(initialMode);
    if (initialMode === 'guided') {
      setIndex(0);
      setMinimized(false);
      setShowTopics(false);
    }
  }, [initialMode]);

  useEffect(() => {
    if (mode === 'guided' && !minimized) panelRef.current?.focus();
  }, [mode, minimized]);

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

  const focusTarget = useCallback(
    (scrollIntoView: boolean) => {
      if (mode !== 'guided' || !step) {
        targetRef.current = null;
        setSpotlight(null);
        return false;
      }
      const element = findTargetElement(step.targetSelectors);
      targetRef.current = element;
      if (!element) {
        setSpotlight(null);
        return false;
      }
      if (scrollIntoView) {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        element.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
      }
      setSpotlight(measureSpotlight(element));
      return true;
    },
    [mode, step],
  );

  useEffect(() => {
    if (mode !== 'guided' || !step) {
      setSpotlight(null);
      return;
    }
    let attempts = 0;
    let scrolled = false;
    const tryLocate = () => {
      const found = focusTarget(!scrolled);
      if (found) scrolled = true;
      attempts += 1;
      if (!found && attempts < 18) {
        timer = window.setTimeout(tryLocate, 120);
      }
    };
    let timer = window.setTimeout(tryLocate, 90);
    const updatePosition = () => {
      if (targetRef.current && document.body.contains(targetRef.current)) {
        setSpotlight(measureSpotlight(targetRef.current));
      } else {
        focusTarget(false);
      }
    };
    const observer = new MutationObserver(() => {
      if (!scrolled) {
        const found = focusTarget(true);
        if (found) scrolled = true;
      } else {
        updatePosition();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [mode, step, focusTarget]);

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
              Faça um tour interativo de {steps.length} passos com destaque direto na tela para
              aprender a criar, editar e acompanhar tudo sozinho.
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
              setMinimized(false);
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
    <>
      {spotlight && !minimized && (
        <div
          className={
            spotlight.top < 44 ? 'tour-spotlight tour-spotlight--tag-bottom' : 'tour-spotlight'
          }
          aria-hidden="true"
          style={{
            top: `${spotlight.top}px`,
            left: `${spotlight.left}px`,
            width: `${spotlight.width}px`,
            height: `${spotlight.height}px`,
          }}
        >
          <span className="tour-spotlight__tag">Veja aqui · {step.focusLabel}</span>
        </div>
      )}

      {minimized ? (
        <div className="tour-pill" role="region" aria-label="Tour guiado recolhido">
          <button
            type="button"
            className="tour-pill__expand"
            onClick={() => {
              setMinimized(false);
              focusTarget(true);
            }}
          >
            <NavIcon id="tour" />
            <span>
              Tour · {safeIndex + 1}/{steps.length} · Expandir
            </span>
          </button>
          <button
            type="button"
            className="tour-pill__close"
            aria-label="Fechar tour guiado"
            onClick={dismiss}
          >
            ×
          </button>
        </div>
      ) : (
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
            <div className="tour-panel__window-actions">
              <button
                type="button"
                className="tour-panel__icon-btn"
                aria-label="Recolher tour para testar a tela"
                title="Recolher tour"
                onClick={() => setMinimized(true)}
              >
                −
              </button>
              <button
                type="button"
                className="tour-panel__close"
                aria-label="Fechar tour guiado"
                onClick={dismiss}
              >
                ×
              </button>
            </div>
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
            <div className="tour-panel__focus-bar">
              <span>
                <strong>Destaque na tela:</strong> {step.focusLabel}
              </span>
              <button
                type="button"
                className="tour-panel__locate"
                onClick={() => focusTarget(true)}
              >
                Mostrar
              </button>
            </div>

            <h2>{step.title}</h2>
            <p id="tour-step-summary" className="tour-panel__summary">
              {step.summary}
            </p>

            <ol className="tour-panel__steps">
              {step.actions.map((action) => (
                <li key={action.label}>
                  <strong>{action.label}:</strong> {action.detail}
                </li>
              ))}
            </ol>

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
      )}
    </>
  );
}
