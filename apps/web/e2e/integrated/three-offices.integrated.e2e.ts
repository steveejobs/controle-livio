import { expect, test } from '@playwright/test';

const offices = [
  {
    organization: 'Aurora Local',
    email: 'admin.aurora@example.test',
    ownClient: /Cliente Ficticio Alfa/,
    foreignClientId: '21000000-0000-4000-8000-000000000001',
  },
  {
    organization: 'Horizonte Local',
    email: 'admin.horizonte@example.test',
    ownClient: /Cliente Ficticio Horizonte/,
    foreignClientId: '31000000-0000-4000-8000-000000000001',
  },
  {
    organization: 'Cedro Local',
    email: 'secretaria.cedro@example.test',
    ownClient: /Cadastro Sintetico Cedro/,
    foreignClientId: '11000000-0000-4000-8000-000000000001',
  },
] as const;

for (const office of offices) {
  test(`navega com o vínculo sintético ${office.organization} e preserva a fronteira do tenant`, async ({
    page,
  }) => {
    const origins = ['http://127.0.0.1:3010', 'http://127.0.0.1:3001', 'http://127.0.0.1:54321'];
    expect(process.env.SUPABASE_LOCAL).toBe('true');
    expect(process.env.NEXT_PUBLIC_API_URL).toBe(`${origins[1]}/v1`);
    expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBe(origins[2]);
    await page.context().route('**/*', (route) => {
      const url = new URL(route.request().url());
      return origins.includes(url.origin) ? route.continue() : route.abort();
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.getByLabel('E-mail').fill(office.email);
    await page.getByRole('textbox', { name: 'Senha' }).fill('LocalOnly-ChangeMe-2026!');
    const sessionResponse = page.waitForResponse(
      (response) => response.url().startsWith(`${origins[1]}/v1/auth/me`) && response.ok(),
    );
    await page.getByRole('button', { name: 'Entrar no sistema' }).click();
    const session = await (await sessionResponse).json();
    expect(session.organization.name).toBe(office.organization);

    const clientResponse = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.origin === origins[1] &&
        url.pathname === '/v1/clients' &&
        response.request().method() === 'GET' &&
        response.ok()
      );
    });
    await page.locator('#primary-navigation').getByRole('button', { name: 'Clientes' }).click();
    const ownResponse = await clientResponse;
    const ownPage = await ownResponse.json();
    expect(ownPage.items.length).toBeGreaterThan(0);
    expect(
      ownPage.items.every(
        (client: { organizationId: string }) => client.organizationId === session.organization.id,
      ),
    ).toBe(true);
    await expect(page.getByText(office.ownClient).first()).toBeVisible();

    if (office.organization === 'Cedro Local') {
      expect(ownPage.total).toBe(77);
      const nextResponse = page.waitForResponse((response) => {
        const url = new URL(response.url());
        return url.origin === origins[1] && url.pathname === '/v1/clients' && response.ok();
      });
      await page.getByRole('button', { name: 'Carregar mais' }).click();
      const nextPage = await (await nextResponse).json();
      expect(nextPage.items[0]?.id).not.toBe(ownPage.items[0]?.id);
    }

    const authorization = await ownResponse.request().headerValue('authorization');
    if (!authorization?.startsWith('Bearer ')) throw new Error('Missing browser authentication');
    const denied = await page.request.get(
      `${origins[1]}/v1/clients/${office.foreignClientId}/overview`,
      { headers: { authorization }, maxRedirects: 0 },
    );
    expect(denied.status()).toBe(404);
  });
}
