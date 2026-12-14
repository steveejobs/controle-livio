export const permissionActions = [
  'view',
  'create',
  'update',
  'delete',
  'export',
  'approve',
  'manage',
] as const;

export const permissionResources = [
  'storage_recovery',
  'organization',
  'users',
  'roles',
  'clients',
  'matters',
  'pipelines',
  'contracts',
  'receivables',
  'payments',
  'receipts',
  'expenses',
  'documents',
  'notes',
  'messages',
  'tasks',
  'calendar',
  'notifications',
  'audit',
  'reports',
] as const;

export type PermissionAction = (typeof permissionActions)[number];
export type PermissionResource = (typeof permissionResources)[number];
export type PermissionCode = `${PermissionResource}:${PermissionAction}`;

export const systemRoleKeys = [
  'administrator',
  'lawyer',
  'secretary',
  'finance',
  'client',
] as const;

export type SystemRoleKey = (typeof systemRoleKeys)[number];

const codes = (resource: PermissionResource, actions: readonly PermissionAction[]) =>
  actions.map((action) => `${resource}:${action}` as PermissionCode);

const allActions = permissionActions;
const workActions = ['view', 'create', 'update', 'export'] as const;
const viewOnly = ['view'] as const;

export const initialRolePermissions: Readonly<Record<SystemRoleKey, readonly PermissionCode[]>> = {
  administrator: [
    ...permissionResources
      .filter((resource) => resource !== 'storage_recovery')
      .flatMap((resource) => codes(resource, allActions)),
    ...codes('storage_recovery', ['view', 'manage']),
  ],
  lawyer: [
    ...codes('clients', workActions),
    ...codes('matters', workActions),
    ...codes('pipelines', viewOnly),
    ...codes('contracts', ['view', 'create', 'update']),
    ...codes('receivables', viewOnly),
    ...codes('receipts', ['view', 'create']),
    ...codes('documents', workActions),
    ...codes('notes', workActions),
    ...codes('messages', workActions),
    ...codes('tasks', workActions),
    ...codes('calendar', workActions),
    ...codes('notifications', ['view', 'update']),
    ...codes('reports', ['view']),
  ],
  secretary: [
    ...codes('clients', workActions),
    ...codes('matters', ['view', 'create', 'update']),
    ...codes('pipelines', viewOnly),
    ...codes('documents', ['view', 'create', 'update']),
    ...codes('receipts', ['view', 'create']),
    ...codes('notes', workActions),
    ...codes('messages', workActions),
    ...codes('tasks', workActions),
    ...codes('calendar', workActions),
    ...codes('notifications', ['view', 'update']),
    ...codes('reports', ['view']),
  ],
  finance: [
    ...codes('clients', viewOnly),
    ...codes('matters', viewOnly),
    ...codes('contracts', ['view', 'create', 'update', 'approve', 'export']),
    ...codes('receivables', ['view', 'create', 'update', 'approve', 'export']),
    ...codes('payments', ['view', 'create', 'update', 'approve', 'export']),
    ...codes('receipts', ['view', 'create', 'approve']),
    ...codes('expenses', ['view', 'create', 'update', 'approve', 'export']),
    ...codes('documents', viewOnly),
    ...codes('messages', ['view', 'create']),
    ...codes('tasks', workActions),
    ...codes('calendar', viewOnly),
    ...codes('notifications', ['view', 'update']),
    ...codes('reports', ['view']),
  ],
  client: [
    ...codes('clients', viewOnly),
    ...codes('matters', viewOnly),
    ...codes('contracts', viewOnly),
    ...codes('receivables', viewOnly),
    ...codes('payments', viewOnly),
    ...codes('receipts', ['view', 'create']),
    ...codes('documents', viewOnly),
    ...codes('messages', ['view', 'create']),
    ...codes('calendar', viewOnly),
    ...codes('notifications', ['view', 'update']),
  ],
};

/** Operational grants that a proprietor may delegate without making the employee an administrator. */
export const individualPermissionGroups = [
  {
    area: 'Clientes',
    resource: 'clients',
    actions: [
      ['view', 'Consultar'],
      ['create', 'Cadastrar'],
      ['update', 'Editar e reativar'],
      ['delete', 'Arquivar'],
    ],
  },
  {
    area: 'Recebíveis e contas',
    resource: 'receivables',
    actions: [
      ['view', 'Consultar saldos e parcelas'],
      ['create', 'Cadastrar cobranças'],
      ['approve', 'Ajustar e renegociar valores'],
    ],
  },
  {
    area: 'Pagamentos',
    resource: 'payments',
    actions: [
      ['view', 'Consultar pagamentos'],
      ['create', 'Registrar pagamentos'],
      ['update', 'Solicitar correções'],
    ],
  },
  {
    area: 'Comprovantes',
    resource: 'receipts',
    actions: [
      ['view', 'Consultar'],
      ['create', 'Enviar'],
      ['approve', 'Conferir e aprovar'],
    ],
  },
  {
    area: 'Despesas',
    resource: 'expenses',
    actions: [
      ['view', 'Consultar'],
      ['create', 'Cadastrar'],
      ['update', 'Editar e registrar quitação'],
      ['approve', 'Aprovar ou rejeitar'],
    ],
  },
  {
    area: 'Contratos',
    resource: 'contracts',
    actions: [
      ['view', 'Consultar'],
      ['create', 'Cadastrar'],
    ],
  },
  {
    area: 'Relatórios financeiros',
    resource: 'reports',
    actions: [['view', 'Consultar indicadores e valores']],
  },
  {
    area: 'Cobrança, processos e CRM',
    resource: 'matters',
    actions: [
      ['view', 'Consultar'],
      ['create', 'Cadastrar'],
      ['update', 'Editar e mover etapas'],
      ['delete', 'Arquivar'],
    ],
  },
  {
    area: 'Fluxos de trabalho',
    resource: 'pipelines',
    actions: [
      ['view', 'Consultar'],
      ['manage', 'Configurar etapas'],
    ],
  },
  {
    area: 'Documentos',
    resource: 'documents',
    actions: [
      ['view', 'Consultar e baixar'],
      ['create', 'Gerar, anexar e solicitar assinatura'],
      ['update', 'Atualizar e versionar'],
    ],
  },
  {
    area: 'Agenda',
    resource: 'calendar',
    actions: [
      ['view', 'Consultar'],
      ['create', 'Criar compromissos'],
      ['update', 'Editar, concluir e cancelar'],
    ],
  },
  {
    area: 'Tarefas',
    resource: 'tasks',
    actions: [
      ['view', 'Consultar'],
      ['create', 'Criar e atribuir'],
      ['update', 'Editar, concluir e reabrir'],
    ],
  },
  {
    area: 'Notas internas',
    resource: 'notes',
    actions: [
      ['view', 'Consultar'],
      ['create', 'Registrar'],
    ],
  },
  {
    area: 'Mensagens',
    resource: 'messages',
    actions: [
      ['view', 'Consultar'],
      ['create', 'Enviar'],
    ],
  },
  {
    area: 'Notificações',
    resource: 'notifications',
    actions: [
      ['view', 'Consultar'],
      ['update', 'Marcar como lidas e configurar dispositivo'],
    ],
  },
] as const;

export const individualPermissionCodes: readonly PermissionCode[] =
  individualPermissionGroups.flatMap(({ resource, actions }) =>
    actions.map(([action]) => `${resource}:${action}` as PermissionCode),
  );

export { canAccessFinance } from './finance-access';

export const individualRolePrefix = 'individual-';
export function isIndividualRole(key: string) {
  return key.startsWith(individualRolePrefix);
}

export function missingIndividualPermissions(selected: readonly string[]): PermissionCode[] {
  const missing = new Set<PermissionCode>();
  const require = (code: PermissionCode) => {
    if (!selected.includes(code)) missing.add(code);
  };
  for (const code of selected) {
    const [resource, action] = code.split(':') as [PermissionResource, PermissionAction];
    if (action !== 'view') require(`${resource}:view`);
    if (code === 'payments:create' || code === 'payments:update') require('receivables:view');
    if (
      resource === 'receipts' &&
      !selected.includes('expenses:view') &&
      !selected.includes('receivables:view')
    )
      require('receivables:view');
    if (
      [
        'receivables:create',
        'payments:create',
        'payments:update',
        'contracts:create',
        'matters:create',
        'documents:create',
        'receipts:create',
      ].includes(code)
    )
      require('clients:view');
    if (resource === 'matters' && action !== 'view') require('pipelines:view');
    if (resource === 'notes' || resource === 'messages') require('clients:view');
  }
  return [...missing];
}
