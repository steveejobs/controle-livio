import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

const web = 'http://127.0.0.1:3010';
const api = 'http://127.0.0.1:3001/v1';
const auth = 'http://127.0.0.1:54321';
const password = 'LocalOnly-ChangeMe-2026!';
const clientId = '11000000-0000-4000-8000-000000000001';
const foreignPipelineId = '22000000-0000-4000-8000-000000000001';

test('converte oportunidade no Chromium e recupera o mesmo cadastro e histórico após reabrir', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(90_000);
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
  await page.goto('/');
  await page.getByLabel('E-mail').fill('admin.aurora@example.test');
  await page.getByRole('textbox', { name: 'Senha' }).fill(password);
  const authenticated = page.waitForResponse(
    (response) => response.url() === `${api}/auth/me` && response.ok(),
  );
  await page.getByRole('button', { name: 'Entrar no sistema' }).click();
  const authorization = await (await authenticated).request().headerValue('authorization');
  if (!authorization?.startsWith('Bearer ')) throw new Error('Missing browser authentication');

  const post = (path: string, data: object, bearer = authorization) =>
    page.request.post(`${api}${path}`, {
      headers: { authorization: bearer },
      data,
      maxRedirects: 0,
    });
  const navigation = page
    .locator('#primary-navigation')
    .getByRole('button', { name: 'CRM jurídico e comercial', exact: true });
  const prefix = randomUUID().slice(0, 8);
  const legalName = `Jurídico QA ${prefix}`;
  const commercialName = `Comercial QA ${prefix}`;
  const title = `Oportunidade QA ${prefix}`;
  const legal = await post('/pipelines', {
    name: legalName,
    kind: 'LEGAL',
    stages: [{ name: 'Triagem QA', position: 0 }],
  });
  expect(legal.status()).toBe(201);
  const destination = (await legal.json()) as { id: string; stages: { id: string }[] };
  const commercial = await post('/pipelines', {
    name: commercialName,
    kind: 'COMMERCIAL',
    stages: [
      { name: 'Novo contato QA', position: 0 },
      { name: 'Proposta QA', position: 1 },
    ],
  });
  expect(commercial.status()).toBe(201);
  const source = (await commercial.json()) as {
    id: string;
    stages: [{ id: string }, { id: string }];
  };
  const created = await post('/matters', {
    clientId,
    pipelineId: source.id,
    currentStageId: source.stages[0].id,
    title,
    reference: `CONVERSAO-QA-${prefix}`,
  });
  expect(created.status()).toBe(201);
  const { id } = (await created.json()) as { id: string };
  const movement = await post(`/matters/${id}/stage-movements`, {
    toStageId: source.stages[1].id,
    reason: 'Histórico comercial anterior à conversão',
  });
  expect(movement.status()).toBe(201);

  const conversion = `/matters/${id}/conversion`;
  expect((await post(conversion, { pipelineId: foreignPipelineId })).status()).toBe(404);
  expect((await post(conversion, { pipelineId: source.id })).status()).toBe(404);
  const foreignAccount = createClient(auth, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const foreign = await foreignAccount.auth.signInWithPassword({
    email: 'admin.horizonte@example.test',
    password,
  });
  if (foreign.error || !foreign.data.session) throw new Error('Synthetic authentication failed');
  expect(
    (
      await post(
        conversion,
        { pipelineId: foreignPipelineId },
        `Bearer ${foreign.data.session.access_token}`,
      )
    ).status(),
  ).toBe(404);

  await navigation.click();
  const card = page.locator('.kanban-card').filter({ hasText: title });
  const action = card.getByRole('button', { name: 'Converter em processo' });
  await action.click();
  const form = card.getByRole('form', { name: `Converter ${title}` });
  await form
    .getByRole('combobox', { name: 'Pipeline jurídico de destino' })
    .selectOption(destination.id);
  const response = page.waitForResponse(
    (result) => result.url() === `${api}${conversion}` && result.request().method() === 'POST',
  );
  await form.getByRole('button', { name: 'Confirmar conversão' }).click();
  const converted = await response;
  expect(converted.status()).toBe(200);
  expect(await converted.json()).toMatchObject({
    id,
    clientId,
    pipelineId: destination.id,
    currentStageId: destination.stages[0]?.id,
    status: 'ACTIVE',
  });
  await expect(page.getByText('Oportunidade convertida em processo jurídico.')).toBeVisible();

  await page.reload();
  await navigation.click();
  const destinationBoard = page.locator('.board').filter({
    has: page.getByRole('heading', { name: legalName, exact: true }),
  });
  await expect(destinationBoard.locator('.kanban-card').filter({ hasText: title })).toHaveCount(1);
  await expect(card).toHaveCount(1);
  await card.getByRole('button', { name: 'Ver acompanhamento' }).click();
  await expect(page.getByText('Histórico comercial anterior à conversão')).toBeVisible();
  await expect(page.getByText('Proposta QA → Triagem QA')).toBeVisible();
  expect((await post(conversion, { pipelineId: destination.id })).status()).toBe(409);
});
