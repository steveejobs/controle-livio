import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

for (const viewport of [
  { width: 360, height: 800 },
  { width: 1440, height: 900 },
]) {
  test(`first-visit spotlight tour, minimize/expand, discreet replay and SVG icons work at ${viewport.width}px`, async ({
    page,
  }) => {
    // The full tour includes reload and an accessibility scan; retain individual assertion deadlines.
    test.setTimeout(60_000);
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: 'reduce' });

    await page.route('**/v1/**', async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname;
      let body: unknown = { recorded: true };
      if (path === '/v1/auth/me') {
        body = {
          user: {
            id: 'tour-qa-user',
            name: 'Secretaria QA',
            email: 'secretaria@example.test',
            permissions: [
              'reports:view',
              'clients:view',
              'clients:create',
              'matters:view',
              'documents:view',
              'tasks:view',
              'calendar:view',
              'notifications:view',
            ],
            isAdministrator: false,
          },
          organization: { id: 'org-qa', name: 'Escritório QA' },
        };
      } else if (path === '/v1/auth/organizations') {
        body = { items: [{ id: 'org-qa', name: 'Escritório QA' }] };
      } else if (path === '/v1/dashboard/summary') {
        body = {
          activeClients: 4,
          activeMatters: 2,
          overdueReceivables: 0,
          openTasks: 3,
          monthlyReceivables: [],
        };
      } else if (path === '/v1/clients') {
        body = { items: [], total: 0 };
      } else if (path === '/v1/tasks') {
        body = [];
      } else if (path === '/v1/notifications') {
        body = { items: [], unread: 0 };
      } else if (path === '/v1/notifications/push/config') {
        body = { enabled: false };
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify(body),
      });
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();

    const welcome = page.getByRole('complementary', { name: 'Boas-vindas ao tour guiado' });
    await expect(welcome).toBeVisible();
    await welcome.getByRole('button', { name: 'Começar tour' }).click();

    const tour = page.getByRole('region', { name: 'Tour guiado do sistema' });
    await expect(tour).toBeVisible();
    await expect(tour.getByRole('heading', { name: 'Busca global no topo' })).toBeVisible();
    await expect(page.locator('.tour-spotlight')).toBeVisible();

    await tour.getByRole('button', { name: 'Próximo' }).click();
    await expect(tour.getByRole('heading', { name: 'Visão geral do escritório' })).toBeVisible();

    await tour.getByRole('button', { name: 'Próximo' }).click();
    await expect(
      tour.getByRole('heading', { name: 'Clientes: cadastrar, ler documento e editar na ficha' }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Clientes', exact: true })).toBeVisible();
    await expect(page.locator('.tour-spotlight')).toBeVisible();

    // Testar recolher para editar na tela e expandir de volta
    await tour.getByRole('button', { name: 'Recolher tour para testar a tela' }).click();
    await expect(page.getByRole('region', { name: 'Tour guiado recolhido' })).toBeVisible();
    await page.getByRole('button', { name: /Expandir/ }).click();
    await expect(tour).toBeVisible();

    await tour.getByRole('button', { name: 'Ver tópicos' }).click();
    await expect(tour.getByRole('button', { name: /Resumo automático de acessos/ })).toHaveCount(0);
    await tour.getByRole('button', { name: /Tarefas: delegar, filtrar e comentar/ }).click();
    await expect(page.getByRole('heading', { name: 'Tarefas', exact: true })).toBeVisible();

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width,
    );
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze())
        .violations,
    ).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(tour).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
    await expect(welcome).toHaveCount(0);

    if (viewport.width === 360) {
      await page.getByRole('button', { name: 'Abrir navegação' }).click();
    }
    const navSvgs = page.locator('#primary-navigation nav button span.nav-icon svg');
    await expect(navSvgs.first()).toBeVisible();
    expect(await navSvgs.count()).toBeGreaterThanOrEqual(7);

    await page.getByRole('button', { name: 'Rever tour' }).click();
    await expect(tour).toBeVisible();
  });
}
