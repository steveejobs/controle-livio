import { expect, test } from '@playwright/test';

const reports = [
  'receivables-due',
  'received',
  'accrual',
  'overdue',
  'aging',
  'cash-forecast',
  'cash-flow',
  'cash-flow-by-client',
  'partial-payments',
  'active-contracts',
  'revenue-by-lawyer',
  'revenue-by-service',
  'delinquent-clients',
  'reconciliation',
];

for (const viewport of [
  { width: 320, height: 800 },
  { width: 360, height: 800 },
  { width: 1440, height: 900 },
]) {
  test(`administrator actions, pipeline stages and all reports at ${viewport.width}px`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      const copied: string[] = [];
      Object.assign(window, { copiedLinksQA: copied });
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (value: string) => {
            copied.push(value);
          },
        },
      });
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const requests: Array<{
      method: string;
      path: string;
      query?: string;
      body?: Record<string, unknown>;
    }> = [];
    const pipelines: Array<Record<string, unknown>> = [];
    const users: Array<Record<string, unknown>> = [];
    const roles: Array<{
      id: string;
      key: string;
      name: string;
      permissions?: Array<{ permission: { resource: string; action: string } }>;
    }> = [
      { id: 'role-lawyer', key: 'lawyer', name: 'Advogado' },
      {
        id: 'role-secretary',
        key: 'secretary',
        name: 'Secretaria',
        permissions: [
          { permission: { resource: 'calendar', action: 'view' } },
          { permission: { resource: 'reports', action: 'view' } },
        ],
      },
      { id: 'role-client', key: 'client', name: 'Cliente' },
    ];
    const assignedRoles = (id: string, submitted: Record<string, unknown> | null) => {
      const codes = submitted?.individualPermissions as string[] | undefined;
      if (codes)
        return [
          {
            role: {
              id: 'private-' + id,
              key: 'individual-' + id,
              name: 'Permissões individuais',
              permissions: codes.map((code) => {
                const [resource, action] = code.split(':');
                return { permission: { resource, action } };
              }),
            },
          },
        ];
      const roleIds = submitted?.roleIds as string[] | undefined;
      return roles.filter(({ id }) => roleIds?.includes(id)).map((role) => ({ role }));
    };
    let accessAlertSettings = { enabled: false, times: ['09:00'], timezone: 'America/Sao_Paulo' };
    let rejectNextExport = false;
    await page.route('**/v1/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const path = url.pathname;
      const method = request.method();
      const submitted = request.postDataJSON() as Record<string, unknown> | null;
      let body: unknown;
      if (['/v1/audit-logs/module-views', '/v1/auth/access'].includes(path) && method === 'POST') {
        body = { recorded: true };
      } else if (path === '/v1/auth/me') {
        body = {
          user: {
            id: 'qa-admin',
            email: 'qa@example.test',
            permissions: [
              'users:view',
              'users:manage',
              'roles:view',
              'roles:manage',
              'clients:view',
              'pipelines:view',
              'pipelines:manage',
              'reports:view',
              'reports:export',
            ],
            isAdministrator: true,
          },
          organization: { name: 'Organização QA' },
          membershipId: 'synthetic-membership',
        };
      } else if (path === '/v1/dashboard/summary') {
        body = {
          activeClients: 0,
          activeMatters: 0,
          overdueReceivables: 0,
          openTasks: 0,
          monthlyReceivables: [],
        };
      } else if (path === '/v1/admin/users' && method === 'GET') {
        body = users;
      } else if (path === '/v1/admin/access-alerts' && method === 'GET') {
        body = accessAlertSettings;
      } else if (path === '/v1/admin/access-alerts' && method === 'PATCH') {
        accessAlertSettings = {
          ...accessAlertSettings,
          ...submitted,
        } as typeof accessAlertSettings;
        body = accessAlertSettings;
      } else if (path === '/v1/admin/users' && method === 'POST') {
        const userId = `user-${users.length + 1}`;
        const user = {
          id: userId,
          status: 'ACTIVE',
          email: submitted?.email,
          fullName: submitted?.fullName,
          clientId: submitted?.clientId,
          roles: assignedRoles(userId, submitted),
          lastLoginAt: '2026-12-01T12:15:00.000Z',
        };
        users.push(user);
        body = {
          ...user,
          ...(submitted?.delivery === 'EMAIL'
            ? {}
            : {
                invitationUrl:
                  'https://example.test/auth/confirm?token_hash=qa-test&type=invite&next=/reset-password',
              }),
        };
      } else if (path === '/v1/admin/users/user-1/status' && method === 'PATCH') {
        users[0] = { ...users[0], status: submitted?.status };
        body = users[0];
      } else if (/^\/v1\/admin\/users\/user-\d+\/roles$/.test(path) && method === 'PATCH') {
        const id = path.split('/')[4]!;
        const index = users.findIndex((user) => user.id === id);
        if (index < 0) throw new Error('Unknown synthetic user');
        users[index] = { ...users[index], roles: assignedRoles(id, submitted) };
        body = users[index];
      } else if (path === '/v1/clients' && method === 'GET') {
        body = { items: [{ id: 'client-qa', displayName: 'Cadastro Cliente QA' }], total: 1 };
      } else if (path === '/v1/admin/users/user-1/recovery-link' && method === 'POST') {
        body = {
          recoveryUrl: 'https://example.test/auth/confirm?token_hash=qa-recovery&type=recovery',
        };
      } else if (path === '/v1/admin/roles' && method === 'GET') {
        body = roles;
      } else if (path === '/v1/admin/roles' && method === 'POST') {
        const role = {
          id: 'role-custom',
          key: String(submitted?.key),
          name: String(submitted?.name),
        };
        roles.push(role);
        body = role;
      } else if (path === '/v1/admin/system-roles/reconcile' && method === 'POST') {
        body = [];
      } else if (path === '/v1/pipelines' && method === 'GET') {
        body = pipelines;
      } else if (path === '/v1/pipelines' && method === 'POST') {
        const stages = submitted?.stages as Array<Record<string, unknown>>;
        const pipeline = {
          id: 'pipeline-1',
          name: submitted?.name,
          kind: submitted?.kind,
          stages: stages.map((stage) => ({ id: 'stage-1', ...stage, isActive: true })),
        };
        pipelines.push(pipeline);
        body = pipeline;
      } else if (path === '/v1/pipelines/pipeline-1/stages' && method === 'POST') {
        const stage = { id: 'stage-2', ...submitted, isActive: true };
        (pipelines[0]?.stages as Array<Record<string, unknown>>).push(stage);
        body = stage;
      } else if (path === '/v1/pipelines/pipeline-1/stages/stage-1' && method === 'PATCH') {
        const stage = (pipelines[0]?.stages as Array<Record<string, unknown>>)[0];
        if (!stage) throw new Error('Missing QA stage');
        Object.assign(stage, submitted);
        body = stage;
      } else if (path.startsWith('/v1/reports/') && path.endsWith('/export.csv')) {
        if (rejectNextExport) {
          rejectNextExport = false;
          await route.fulfill({
            status: 503,
            contentType: 'application/json',
            headers: { 'access-control-allow-origin': '*' },
            body: JSON.stringify({ message: 'Exportação indisponível no teste' }),
          });
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: 'text/csv',
          headers: { 'access-control-allow-origin': '*' },
          body: '\ufeffmonth,amount\n2026-10,10.00\n',
        });
        requests.push({ method, path, query: url.search });
        return;
      } else if (path.startsWith('/v1/reports/')) {
        const reportPage = Number(url.searchParams.get('page') ?? 1);
        const size = Number(url.searchParams.get('pageSize') ?? 50);
        const total = path.endsWith('/reconciliation/page') ? 120 : 0;
        const rows = Array.from(
          { length: Math.max(0, Math.min(size, total - (reportPage - 1) * size)) },
          (_, i) => ({
            reference: 'QA-' + ((reportPage - 1) * size + i + 1),
            currency: 'BRL',
            payment_amount: '10.00',
            status: 'CONFIRMED',
          }),
        );
        body = {
          basis: 'qa',
          rows,
          total,
          page: reportPage,
          pageSize: size,
          pages: Math.ceil(total / size),
        };
      } else {
        throw new Error(`Unexpected API request: ${method} ${path}`);
      }
      requests.push({ method, path, query: url.search, body: submitted ?? undefined });
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(body),
      });
    });

    const navigate = async (label: string) => {
      if (viewport.width <= 360)
        await page.getByRole('button', { name: 'Abrir navegação' }).click();
      await page.locator('#primary-navigation').getByRole('button', { name: label }).click();
    };
    await page.goto('/');
    await navigate('Usuários e permissões');
    await expect(page.getByRole('heading', { name: 'Equipe' })).toBeVisible();
    await expect
      .poll(
        () => requests.filter((r) => r.path === '/v1/auth/access' && r.method === 'POST').length,
      )
      .toBe(1);
    await expect(page.getByRole('heading', { name: 'Resumo de acessos' })).toBeVisible();
    await page.getByLabel('Receber resumo automático de acessos').check();
    await page.getByLabel('Horário 1').fill('09:15');
    await page.getByRole('button', { name: 'Adicionar horário' }).click();
    await page.getByRole('button', { name: 'Salvar horários' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'Horários dos alertas' }),
    ).toBeVisible();
    expect(
      requests.find(
        (request) => request.path === '/v1/admin/access-alerts' && request.method === 'PATCH',
      )?.body,
    ).toMatchObject({ enabled: true, times: ['09:15', '09:00'] });
    for (let index = 0; index < 3; index += 1)
      await page.getByRole('button', { name: 'Adicionar horário' }).click();
    await expect(page.getByRole('button', { name: 'Adicionar horário' })).toBeDisabled();
    await page.getByRole('button', { name: 'Remover horário 2', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Adicionar horário' })).toBeEnabled();
    await page.getByRole('button', { name: 'Salvar horários' }).click();
    await expect
      .poll(
        () =>
          requests.filter((r) => r.path === '/v1/admin/access-alerts' && r.method === 'PATCH')
            .length,
      )
      .toBe(2);
    expect(
      requests.filter((r) => r.path === '/v1/admin/access-alerts' && r.method === 'PATCH').at(-1)
        ?.body,
    ).toMatchObject({ times: ['09:15', '12:00', '15:00', '18:00'] });
    expect(requests.filter((request) => request.path.endsWith('/reconcile'))).toHaveLength(0);
    await page.getByText('Criar perfil personalizado', { exact: true }).click();
    await page.getByLabel('Nome do perfil').fill('Consulta interna');
    await page.getByLabel('Identificador do perfil').fill('consulta-interna');
    await page.getByRole('button', { name: 'Adicionar permissão' }).click();
    await page.getByRole('combobox', { name: 'Área', exact: true }).selectOption('reports');
    await page.getByRole('button', { name: 'Adicionar permissão' }).click();
    await page.getByRole('button', { name: 'Remover permissão Clientes · Consultar' }).click();
    await page.getByRole('button', { name: 'Salvar perfil' }).click();
    await expect(page.getByText('Perfil Consulta interna criado.')).toBeVisible();
    await expect(page.getByRole('option', { name: 'Consulta interna' })).toHaveCount(1);
    expect(
      requests.find(({ path, method }) => path === '/v1/admin/roles' && method === 'POST')?.body,
    ).toMatchObject({
      key: 'consulta-interna',
      name: 'Consulta interna',
      permissions: [{ resource: 'reports', action: 'view' }],
    });
    await page.getByLabel('Nome completo').fill('Profissional QA');
    await page.getByLabel('E-mail', { exact: true }).fill('professional@example.test');
    await page.getByLabel('Perfil de acesso').selectOption('role-lawyer');
    await page.getByRole('button', { name: 'Cadastrar e gerar convite' }).click();
    await expect(
      page.getByText(
        'Acesso criado. Compartilhe o link com a pessoa convidada para ela definir a senha.',
      ),
    ).toBeVisible();
    await expect(page.getByLabel('Link de convite', { exact: true })).toHaveValue(
      /token_hash=qa-test/,
    );
    await page.getByRole('button', { name: 'Copiar link', exact: true }).click();
    await expect(page.getByText('Link de convite copiado.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Ocultar link', exact: true }).click();
    await expect(page.getByLabel('Link de convite', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Redefinir senha' })).toBeVisible();
    await page.getByRole('button', { name: 'Redefinir senha' }).click();
    await expect(page.getByLabel('Link de redefinição de senha')).toHaveValue(
      /token_hash=qa-recovery/,
    );
    await page.getByRole('button', { name: 'Copiar link', exact: true }).click();
    await expect(page.getByText('Link de redefinição copiado.', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => Reflect.get(window, 'copiedLinksQA') as string[])).toEqual([
      'https://example.test/auth/confirm?token_hash=qa-test&type=invite&next=/reset-password',
      'https://example.test/auth/confirm?token_hash=qa-recovery&type=recovery',
    ]);
    await page.getByRole('button', { name: 'Ocultar link', exact: true }).click();
    await expect(page.getByLabel('Link de redefinição de senha')).toHaveCount(0);
    expect(
      requests.find((request) => request.path === '/v1/admin/users' && request.method === 'POST')
        ?.body,
    ).toMatchObject({ roleIds: ['role-lawyer'], email: 'professional@example.test' });
    await page.getByRole('button', { name: 'Suspender', exact: true }).click();
    await expect(page.getByText('Usuário suspenso.', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Redefinir senha', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Reativar', exact: true }).click();
    await expect(page.getByText('Usuário reativado.', { exact: true })).toBeVisible();
    expect(requests.filter((r) => r.path.endsWith('/status')).map((r) => r.body?.status)).toEqual([
      'SUSPENDED',
      'ACTIVE',
    ]);
    await page.getByLabel('Nome completo').fill('Secretaria QA');
    await page.getByLabel('E-mail', { exact: true }).fill('secretary@example.test');
    await page.getByLabel('Perfil de acesso').selectOption('role-secretary');
    await page.getByRole('combobox', { name: 'Como entregar o convite' }).selectOption('EMAIL');
    await page.getByRole('button', { name: 'Cadastrar e enviar convite', exact: true }).click();
    await expect(
      page.getByText(
        'Convite enviado. A pessoa convidada poderá definir a senha e entrar pelo login normal.',
        { exact: true },
      ),
    ).toBeVisible();
    expect(
      requests.filter((r) => r.path === '/v1/admin/users' && r.method === 'POST').at(-1)?.body,
    ).toMatchObject({
      delivery: 'EMAIL',
      roleIds: ['role-secretary'],
      email: 'secretary@example.test',
    });
    await expect(page.getByLabel('Link de convite', { exact: true })).toHaveCount(0);
    const professional = page.getByRole('row').filter({ hasText: 'professional@example.test' });
    await professional.getByRole('button', { name: 'Alterar perfis' }).click();
    const editor = page.getByRole('form', { name: 'Perfis de Profissional QA' });
    await expect(editor.getByRole('heading')).toBeFocused();
    await expect(editor.getByRole('checkbox', { name: 'Advogado' })).toBeChecked();
    await editor.getByRole('checkbox', { name: 'Advogado' }).uncheck();
    await expect(editor.getByRole('button', { name: 'Salvar perfis' })).toBeDisabled();
    await editor.getByRole('checkbox', { name: 'Secretaria' }).check();
    await editor.getByRole('button', { name: 'Salvar perfis' }).click();
    await expect(professional.getByRole('cell', { name: 'Secretaria' })).toBeVisible();
    await expect(professional.getByRole('button', { name: 'Alterar perfis' })).toBeFocused();
    expect(requests.find((entry) => entry.path.endsWith('/user-1/roles'))?.body).toEqual({
      roleIds: ['role-secretary'],
    });
    expect(requests.filter((entry) => entry.path === '/v1/clients')).toHaveLength(0);

    // Direct selection at invitation and editing must replace grants, not accumulate roles.
    await page.getByLabel('Nome completo').fill('Secretaria individual QA');
    await page.getByLabel('E-mail', { exact: true }).fill('individual@example.test');
    await page.getByLabel('Perfil de acesso').selectOption('role-secretary');
    await page.getByRole('combobox', { name: 'Como entregar o convite' }).selectOption('LINK');
    await page.getByRole('checkbox', { name: 'Personalizar permissões no convite' }).check();
    const invite = page.getByRole('group', { name: 'Permissões individuais do profissional' });
    await expect(
      invite.getByRole('checkbox', {
        name: 'Relatórios financeiros · Consultar indicadores e valores',
      }),
    ).toBeChecked();
    await invite.getByRole('button', { name: 'Limpar seleção' }).click();
    await expect(page.getByRole('button', { name: 'Cadastrar e gerar convite' })).toBeDisabled();
    await invite
      .getByRole('checkbox', { name: 'Agenda · Criar compromissos', exact: true })
      .check();
    await expect(page.getByRole('button', { name: 'Cadastrar e gerar convite' })).toBeDisabled();
    await invite.getByRole('button', { name: 'Incluir consultas necessárias' }).click();
    await invite
      .getByRole('checkbox', { name: 'Agenda · Editar, concluir e cancelar', exact: true })
      .check();
    await invite.getByRole('checkbox', { name: 'Clientes · Consultar', exact: true }).check();
    await expect(
      invite.getByRole('checkbox', {
        name: 'Relatórios financeiros · Consultar indicadores e valores',
      }),
    ).not.toBeChecked();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width,
    );
    await page.getByRole('button', { name: 'Cadastrar e gerar convite' }).click();
    const individualRow = page.getByRole('row').filter({ hasText: 'individual@example.test' });
    await expect(individualRow.getByRole('cell', { name: 'Permissões individuais' })).toBeVisible();
    await expect(individualRow.getByText('01/12/2026, 09:15', { exact: false })).toBeVisible();
    const lastInvite = requests
      .filter((r) => r.path === '/v1/admin/users' && r.method === 'POST')
      .at(-1)?.body;
    expect(lastInvite?.roleIds).toEqual([]);
    expect((lastInvite?.individualPermissions as string[]).sort()).toEqual([
      'calendar:create',
      'calendar:update',
      'calendar:view',
      'clients:view',
    ]);
    await page.getByRole('button', { name: 'Ocultar link', exact: true }).click();
    await individualRow.getByRole('button', { name: 'Alterar perfis' }).click();
    const individualEditor = page.getByRole('form', { name: 'Perfis de Secretaria individual QA' });
    await expect(
      individualEditor.getByRole('checkbox', {
        name: 'Personalizar permissões deste profissional',
      }),
    ).toBeChecked();
    await expect(
      individualEditor.getByRole('checkbox', { name: 'Agenda · Criar compromissos', exact: true }),
    ).toBeChecked();
    await individualEditor
      .getByRole('checkbox', { name: 'Agenda · Criar compromissos', exact: true })
      .uncheck();
    await individualEditor
      .getByRole('checkbox', { name: 'Agenda · Editar, concluir e cancelar', exact: true })
      .uncheck();
    await individualEditor
      .getByRole('checkbox', { name: 'Tarefas · Consultar', exact: true })
      .check();
    await individualEditor.getByRole('button', { name: 'Salvar perfis' }).click();
    await expect(individualRow.getByRole('button', { name: 'Alterar perfis' })).toBeFocused();
    expect(
      (
        requests.filter((r) => r.path.endsWith('/user-3/roles')).at(-1)?.body
          ?.individualPermissions as string[]
      ).sort(),
    ).toEqual(['calendar:view', 'clients:view', 'tasks:view']);
    await individualRow.getByRole('button', { name: 'Alterar perfis' }).click();
    await expect(
      individualEditor.getByRole('checkbox', { name: 'Agenda · Criar compromissos', exact: true }),
    ).not.toBeChecked();
    await expect(
      individualEditor.getByRole('checkbox', { name: 'Tarefas · Consultar', exact: true }),
    ).toBeChecked();
    await individualEditor.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(professional.getByRole('cell', { name: 'Secretaria', exact: true })).toBeVisible();

    await page.getByLabel('Nome completo').fill('Cliente Portal QA');
    await page.getByLabel('E-mail', { exact: true }).fill('client-portal@example.test');
    await page.getByLabel('Perfil de acesso').selectOption('role-client');
    await page.getByRole('combobox', { name: 'Como entregar o convite' }).selectOption('LINK');
    await expect(page.getByRole('button', { name: 'Cadastrar e gerar convite' })).toBeDisabled();
    await page.getByRole('combobox', { name: 'Cliente', exact: true }).selectOption('client-qa');
    await page.getByRole('button', { name: 'Cadastrar e gerar convite' }).click();
    await expect(
      page.getByRole('row').filter({ hasText: 'client-portal@example.test' }),
    ).toBeVisible();
    expect(
      requests.filter((entry) => entry.path === '/v1/admin/users' && entry.method === 'POST').at(-1)
        ?.body,
    ).toMatchObject({
      clientId: 'client-qa',
      roleIds: ['role-client'],
      email: 'client-portal@example.test',
    });
    await page.getByRole('button', { name: 'Ocultar link', exact: true }).click();

    await page.getByRole('button', { name: 'Atualizar permissões padrão' }).click();
    await expect
      .poll(() => requests.filter((request) => request.path.endsWith('/reconcile')).length)
      .toBe(1);

    await navigate('Pipelines');
    await page.getByRole('button', { name: 'Novo pipeline' }).click();
    await page.getByLabel('Nome do fluxo').fill('Fluxo QA');
    const pipelineKind = page.getByLabel('Tipo de fluxo');
    await expect(pipelineKind).toHaveValue('LEGAL');
    await expect(page.getByLabel('Nome da primeira etapa')).toHaveAttribute(
      'placeholder',
      'Triagem',
    );
    await pipelineKind.selectOption('COMMERCIAL');
    await expect(page.getByLabel('Nome da primeira etapa')).toHaveAttribute(
      'placeholder',
      'Novo contato',
    );
    await page.getByLabel('Nome da primeira etapa').fill('Entrada');
    await page.getByRole('button', { name: 'Criar pipeline' }).click();
    await expect(page.getByRole('heading', { name: 'Fluxo QA' })).toBeVisible();
    await page.getByRole('button', { name: 'Adicionar etapa' }).click();
    await page.getByLabel('Nome da etapa').fill('Conclusão');
    await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
    await expect(page.getByText('Etapa adicionada.')).toBeVisible();
    await page.getByRole('button', { name: 'Desativar' }).first().click();
    await expect(page.getByText('Etapa atualizada.')).toBeVisible();

    await navigate('Relatórios');
    await expect(page.getByRole('heading', { name: 'Relatórios' })).toBeVisible();
    const reportSelect = page.getByRole('combobox', { name: 'Relatório' });
    for (const report of reports) {
      await reportSelect.selectOption(report);
      if (report === 'received') {
        await page.getByLabel('Data inicial').fill('2026-01-01');
        await page.getByLabel('Data final').fill('2026-11-30');
        for (const group of ['day', 'week', 'month']) {
          await page.getByRole('combobox', { name: 'Agrupar por' }).selectOption(group);
          await expect
            .poll(() =>
              requests.some(
                (request) =>
                  request.path === '/v1/reports/received/page' &&
                  new URLSearchParams(request.query).get('groupBy') === group &&
                  new URLSearchParams(request.query).get('to') === '2026-11-30',
              ),
            )
            .toBe(true);
        }
      }
      await expect
        .poll(() => requests.some((request) => request.path.startsWith(`/v1/reports/${report}`)))
        .toBe(true);
      if (report === 'reconciliation') {
        const table = page.getByRole('region', { name: 'Registros do relatório' });
        await expect(table.locator('tbody tr')).toHaveCount(50);
        await expect(page.getByText('Página 1 de 3 · 120 registros')).toBeVisible();
        await expect(table.getByRole('columnheader', { name: 'Valor do pagamento' })).toBeVisible();
        await expect(table.getByText('Confirmado', { exact: true })).toHaveCount(50);
        await page.getByRole('button', { name: 'Próxima', exact: true }).click();
        await expect(table.getByText('QA-51', { exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Próxima', exact: true }).click();
        await expect(table.locator('tbody tr')).toHaveCount(20);
        await expect(page.getByRole('button', { name: 'Próxima', exact: true })).toBeDisabled();
        await page.getByRole('button', { name: 'Anterior', exact: true }).click();
        await expect(table.getByText('QA-51', { exact: true })).toBeVisible();
      }
      await test.step(`export CSV ${report}`, async () => {
        // Chromium drops burst downloads after ten requests within one second
        // (LocalFrame::ShouldThrottleDownload). Exercise each export at a human
        // pace without disabling browser safeguards or retrying lost downloads.
        await page.waitForTimeout(200);
        try {
          const [download] = await Promise.all([
            page.waitForEvent('download', { timeout: 10_000 }),
            page.getByRole('button', { name: 'Exportar CSV' }).click(),
          ]);
          expect(download.suggestedFilename()).toBe(`livio-${report}.csv`);
          expect(await download.failure()).toBeNull();
        } catch (error) {
          const requested = requests.some(
            (request) => request.path === `/v1/reports/${report}/export.csv`,
          );
          throw new Error(`CSV_DOWNLOAD_FAILED report=${report} requestObserved=${requested}`, {
            cause: error,
          });
        }
      });
    }
    await reportSelect.selectOption('receivables-due');
    rejectNextExport = true;
    await page.getByRole('button', { name: 'Exportar CSV' }).click();
    const retryExport = page.getByRole('button', { name: 'Tentar exportar novamente' });
    await expect(retryExport).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 10_000 }),
      retryExport.click(),
    ]);
    expect(download.suggestedFilename()).toBe('livio-receivables-due.csv');
    expect(await download.failure()).toBeNull();
    expect(requests.some((request) => request.path.endsWith('/export.csv'))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width,
    );
  });
}
