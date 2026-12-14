import { expect, test } from '@playwright/test';

const offices = [
  { id: '10000000-0000-4000-8000-000000000001', name: 'Escritório Aurora' },
  { id: '20000000-0000-4000-8000-000000000001', name: 'Escritório Horizonte' },
] as const;
const profileId = '30000000-0000-4000-8000-000000000001';
const user = {
  id: profileId,
  aud: 'authenticated',
  email: 'qa-organizacoes@example.test',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-10-21T00:00:00Z',
};
const cors = { 'access-control-allow-origin': '*' };

for (const width of [360, 1440]) {
  test(`seleciona e troca a organização sem reutilizar o contexto anterior em ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    const [aurora, horizonte] = offices;
    let eligible: readonly (typeof offices)[number][] = offices;
    const accessEvents: string[] = [];
    const clientRequests: string[] = [];

    await page.route('**/v1/**', async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      const organizationId = request.headers()['x-organization-id'] ?? '';
      const allowed = eligible.find(({ id }) => id === organizationId);
      let status = 200;
      let json: unknown;
      if (path === '/v1/auth/me') {
        if (!request.headers().authorization || !allowed) {
          status = 401;
          json = { message: 'Selecione uma organização válida' };
        } else {
          json = {
            user: { ...user, permissions: ['clients:view'] },
            organization: allowed,
          };
        }
      } else if (path === '/v1/auth/organizations') {
        json = { items: eligible };
      } else if (path === '/v1/auth/access') {
        accessEvents.push(organizationId);
        json = { recorded: true };
      } else if (path === '/v1/clients') {
        clientRequests.push(organizationId);
        json = {
          items: [{ id: organizationId, type: 'PERSON', displayName: `Cliente ${allowed?.name}` }],
          total: 1,
        };
      } else if (path === '/v1/audit-logs/module-views') {
        json = { recorded: true };
      } else {
        throw new Error(`Requisição inesperada: ${path}`);
      }
      await route.fulfill({ status, json, headers: cors });
    });
    await page.route('**/auth/v1/token**', async (route) => {
      const header = Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url');
      const claims = Buffer.from(
        JSON.stringify({ sub: profileId, exp: Math.floor(Date.now() / 1000) + 3600 }),
      ).toString('base64url');
      await route.fulfill({
        status: 200,
        headers: cors,
        json: {
          access_token: `${header}.${claims}.Zml4dHVyZQ`,
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'fixture-refresh-token',
          user,
        },
      });
    });

    await page.goto('/');
    await page.getByLabel('E-mail').fill(user.email);
    await page.getByLabel('Senha', { exact: true }).fill('Senha-sintetica-1!');
    await page.getByRole('button', { name: 'Entrar no sistema' }).click();
    await expect(page.getByRole('heading', { name: 'Escolha a organização' })).toBeVisible();
    await expect(page.locator('#primary-navigation')).toHaveCount(0);
    expect(clientRequests).toEqual([]);
    await page.getByRole('combobox', { name: 'Organização', exact: true }).selectOption(aurora.id);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText(`Cliente ${aurora.name}`)).toBeVisible();

    if (width === 360) await page.getByRole('button', { name: 'Abrir navegação' }).click();
    await page.getByLabel('Trocar organização').selectOption(horizonte.id);
    await expect(page.getByText(`Cliente ${horizonte.name}`)).toBeVisible();
    await expect(page.getByText(`Cliente ${aurora.name}`)).toHaveCount(0);
    await page.reload();
    await expect(page.getByText(`Cliente ${horizonte.name}`)).toBeVisible();

    eligible = [aurora];
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Escolha a organização' })).toBeVisible();
    await expect(page.getByRole('option', { name: horizonte.name })).toHaveCount(0);
    await expect(page.getByText(`Cliente ${horizonte.name}`)).toHaveCount(0);
    await page.getByRole('combobox', { name: 'Organização', exact: true }).selectOption(aurora.id);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText(`Cliente ${aurora.name}`)).toBeVisible();
    expect(accessEvents).toEqual([aurora.id, horizonte.id, aurora.id]);
    expect(clientRequests).toEqual([aurora.id, horizonte.id, horizonte.id, aurora.id]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  });
}
