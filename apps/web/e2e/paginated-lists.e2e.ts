import { expect, test } from '@playwright/test';

test('processes and documents load the next page without hiding earlier records', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  let matterPageTwoAttempts = 0;
  await page.route('**/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const pathname = url.pathname;
    const pageNumber = Number(url.searchParams.get('page') ?? '1');
    const headers = { 'access-control-allow-origin': '*' };
    let status = 200;
    let body: unknown;

    if (pathname === '/v1/audit-logs/module-views' && request.method() === 'POST') {
      body = { recorded: true };
    } else if (pathname === '/v1/auth/me') {
      body = {
        user: {
          id: 'paged-admin',
          email: 'qa@example.test',
          permissions: ['matters:view', 'documents:view'],
        },
        organization: { name: 'Organização QA' },
      };
    } else if (pathname === '/v1/matters') {
      if (url.searchParams.has('search')) {
        const search = url.searchParams.get('search');
        if (search === 'Falha') {
          await route.fulfill({ status: 503, headers, json: { message: 'Busca indisponível' } });
          return;
        }
        body = {
          total: search === 'Vazio' ? 0 : 1,
          items:
            search === 'Vazio'
              ? []
              : [{ id: 'matter-special', reference: 'P-ESPECIAL', title: 'Processo Especial' }],
        };
      } else {
        if (pageNumber === 2) {
          matterPageTwoAttempts += 1;
          if (matterPageTwoAttempts === 1) status = 503;
        }
        body =
          status === 503
            ? { message: 'Falha temporária' }
            : {
                total: 26,
                items: Array.from({ length: pageNumber === 1 ? 25 : 1 }, (_, index) => {
                  const number = pageNumber === 1 ? index + 1 : 26;
                  return {
                    id: `matter-${number}`,
                    reference: `P-${number}`,
                    title: `Processo ${number}`,
                    status: 'ACTIVE',
                    priority: 'MEDIUM',
                    client: { id: 'client-1', displayName: 'Cliente QA' },
                  };
                }),
              };
      }
    } else if (pathname === '/v1/matters/matter-special/timeline') {
      body = {
        matter: {
          id: 'matter-special',
          reference: 'P-ESPECIAL',
          title: 'Processo Especial',
          status: 'ACTIVE',
          priority: 'MEDIUM',
          client: { id: 'client-1', displayName: 'Cliente QA' },
        },
        entries: [],
      };
    } else if (pathname === '/v1/documents') {
      body = {
        total: 26,
        items: Array.from({ length: pageNumber === 1 ? 25 : 1 }, (_, index) => {
          const number = pageNumber === 1 ? index + 1 : 26;
          return {
            id: `document-${number}`,
            title: `Documento ${number}`,
            visibility: 'INTERNAL',
            updatedAt: '2026-10-20T12:00:00Z',
          };
        }),
      };
    } else {
      throw new Error(`Unexpected API request: ${request.method()} ${pathname}`);
    }

    await route.fulfill({
      status,
      headers,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Processos' })).toBeVisible();
  await expect(page.getByText('Processo 25')).toBeVisible();
  await page.getByRole('button', { name: 'Carregar mais' }).click();
  await expect(page.getByRole('alert').getByText('Falha temporária')).toBeVisible();
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByText('Processo 26')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Processo 1', exact: true })).toBeVisible();
  expect(matterPageTwoAttempts).toBe(2);

  await page.getByRole('button', { name: 'Abrir navegação' }).click();
  await page.locator('#primary-navigation').getByRole('button', { name: 'Documentos' }).click();
  await expect(page.getByRole('heading', { name: 'Documentos' })).toBeVisible();
  await expect(page.getByText('Documento 25')).toBeVisible();
  await page.getByRole('button', { name: 'Carregar mais' }).click();
  await expect(page.getByText('Documento 26')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Documento 1', exact: true })).toBeVisible();
  const search = page.getByRole('combobox', { name: 'Busca global' });
  await search.fill('Falha');
  await expect(page.getByText('Não foi possível buscar. Tente novamente.')).toBeVisible();
  await search.fill('Vazio');
  await expect(page.getByText('Nenhum resultado encontrado.')).toBeVisible();
  await search.fill('Especial');
  await expect(
    page.getByRole('option', { name: 'Processo: P-ESPECIAL - Processo Especial' }),
  ).toBeVisible();
  await search.press('ArrowUp');
  await expect(search).toHaveAttribute('aria-activedescendant', /-0$/);
  await search.press('Escape');
  await expect(search).toHaveAttribute('aria-expanded', 'false');
  await search.fill('Especial novamente');
  await expect(
    page.getByRole('option', { name: 'Processo: P-ESPECIAL - Processo Especial' }),
  ).toBeVisible();
  await search.press('ArrowDown');
  await search.press('Enter');
  await expect(page.getByRole('heading', { name: 'Processos' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('global search opens a client while the Clients module is already active', async ({
  page,
}) => {
  const clients = [
    { id: 'client-search', type: 'PERSON', displayName: 'Cliente QA da busca' },
    { id: 'client-search-next', type: 'PERSON', displayName: 'Outro cliente QA' },
  ];
  await page.route('**/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let body: unknown;
    if (path === '/v1/auth/me') {
      body = {
        user: { id: 'qa-search', email: 'qa@example.test', permissions: ['clients:view'] },
        organization: { name: 'Organização QA' },
      };
    } else if (path === '/v1/clients') {
      body = { items: clients, total: clients.length };
    } else if (path.startsWith('/v1/clients/') && path.endsWith('/overview')) {
      const client = clients.find(({ id }) => path === '/v1/clients/' + id + '/overview');
      expect(client).toBeDefined();
      body = {
        client,
        contacts: [],
        matters: [],
        contracts: [],
        financial: { outstanding: [], receivables: [], payments: [] },
        documents: [],
        internalNotes: [],
        clientMessages: [],
      };
    } else if (path.startsWith('/v1/audit-logs/')) {
      body = { recorded: true };
    } else {
      throw new Error('Unexpected QA API request: ' + path);
    }
    await route.fulfill({ json: body, headers: { 'access-control-allow-origin': '*' } });
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Clientes', exact: true })).toBeVisible();
  for (const client of clients) {
    await page.getByRole('combobox', { name: 'Busca global' }).fill(client.displayName);
    const overview = page.waitForResponse(
      (response) => new URL(response.url()).pathname === '/v1/clients/' + client.id + '/overview',
    );
    await page.getByRole('option', { name: 'Cliente: ' + client.displayName }).click();
    expect((await overview).status()).toBe(200);
    await expect(
      page.getByRole('heading', { name: client.displayName, exact: true }),
    ).toBeVisible();
  }
  await expect(page.getByRole('heading', { name: clients[0]!.displayName })).toHaveCount(0);
});
