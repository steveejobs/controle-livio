import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const web = 'http://127.0.0.1:3010';
const api = 'http://127.0.0.1:3001/v1';
const auth = 'http://127.0.0.1:54321';
const password = 'LocalOnly-ChangeMe-2026!';
const clientId = '21000000-0000-4000-8000-000000000001';
const clientName = 'Cliente Ficticio Horizonte';
const resource = `/clients/${clientId}`;

test('reativa o mesmo cadastro no Chromium sem recuperar sessões antigas do portal', async ({
  page,
  baseURL,
}) => {
  expect(baseURL).toBe(web);
  expect(process.env.SUPABASE_LOCAL).toBe('true');
  expect(process.env.NEXT_PUBLIC_API_URL).toBe(api);
  expect(process.env.NEXT_PUBLIC_SUPABASE_URL).toBe(auth);
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!key) throw new Error('Missing disposable Auth configuration');

  const origins = new Set([web, new URL(api).origin, auth]);
  await page
    .context()
    .route('**/*', (route) =>
      origins.has(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
    );
  const signIn = async (email: string) => {
    const sdk = createClient(auth, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await sdk.auth.signInWithPassword({ email, password });
    if (error || !data.session) throw new Error('Synthetic sign-in failed');
    return `Bearer ${data.session.access_token}`;
  };
  const portal = () => signIn('cliente.horizonte@example.test');
  const before = await portal();
  const foreign = await signIn('admin.aurora@example.test');
  const get = (path: string, authorization: string) =>
    page.request.get(`${api}${path}`, { headers: { authorization }, maxRedirects: 0 });
  const reactivate = (authorization: string) =>
    page.request.patch(`${api}${resource}/reactivate`, {
      headers: { authorization },
      maxRedirects: 0,
    });
  expect((await get('/auth/me', before)).status()).toBe(200);
  expect((await reactivate(foreign)).status()).toBe(404);
  expect((await reactivate(before)).status()).toBe(403);

  await page.goto('/');
  await page.getByLabel('E-mail').fill('admin.horizonte@example.test');
  await page.getByRole('textbox', { name: 'Senha' }).fill(password);
  const authenticated = page.waitForResponse(
    (response) => response.url() === `${api}/auth/me` && response.ok(),
  );
  await page.getByRole('button', { name: 'Entrar no sistema' }).click();
  const admin = await (await authenticated).request().headerValue('authorization');
  if (!admin?.startsWith('Bearer ')) throw new Error('Missing browser authentication');
  const saved = await get(resource, admin);
  expect(saved.status()).toBe(200);
  const original = (await saved.json()) as { id: string; displayName: string; contacts: unknown[] };
  expect(original.id).toBe(clientId);

  try {
    const openClients = () =>
      page
        .locator('#primary-navigation')
        .getByRole('button', { name: 'Clientes', exact: true })
        .click();
    const row = () => page.getByRole('row').filter({ hasText: clientName });
    await openClients();
    await row().getByRole('button', { name: 'Abrir' }).click();
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: 'Arquivar cliente' }).click();
    await expect(page.getByText('Cliente arquivado.', { exact: true })).toBeVisible();
    expect((await get(resource, admin)).status()).toBe(404);
    expect((await get('/auth/me', before)).status()).toBe(401);
    const during = await portal();
    expect((await get('/auth/me', during)).status()).toBe(401);

    await page
      .getByRole('combobox', { name: 'Situação dos clientes', exact: true })
      .selectOption('archived');
    page.once('dialog', (dialog) => void dialog.accept());
    await row().getByRole('button', { name: 'Reativar', exact: true }).click();
    await expect(page.getByText('Cliente reativado.', { exact: true })).toBeVisible();
    await expect(row()).toHaveCount(0);
    expect((await get('/auth/me', before)).status()).toBe(401);
    expect((await get('/auth/me', during)).status()).toBe(401);
    expect((await get('/auth/me', await portal())).status()).toBe(200);

    await page.reload();
    await openClients();
    await row().getByRole('button', { name: 'Abrir' }).click();
    await expect(page.getByRole('heading', { name: clientName, exact: true })).toBeVisible();
    const reopened = await get(resource, admin);
    expect(reopened.status()).toBe(200);
    expect(await reopened.json()).toMatchObject({
      id: original.id,
      displayName: original.displayName,
      contacts: original.contacts,
    });
  } finally {
    expect((await reactivate(admin)).status()).toBe(204);
  }
});
