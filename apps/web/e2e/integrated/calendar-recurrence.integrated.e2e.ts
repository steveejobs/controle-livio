import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '@livio/db';

const organizationA = '10000000-0000-4000-8000-000000000001';
const organizationB = '20000000-0000-4000-8000-000000000001';
const email = 'qa-tasks.aurora@example.test';
const syntheticPassword = 'LocalOnly-ChangeMe-2026!';
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
const day = 86_400_000;

function localEndpoint(value: string | undefined, protocols: readonly string[]) {
  if (!value) throw new Error('Missing disposable endpoint');
  const url = new URL(value);
  if (!loopback.has(url.hostname) || !protocols.includes(url.protocol))
    throw new Error('Calendar recurrence acceptance requires disposable loopback infrastructure');
  return url.href.replace(/\/$/, '');
}

test.use({ timezoneId: 'UTC', viewport: { width: 1440, height: 900 } });

test('agenda cria e reabre uma série auditável com pausa, edição e avisos persistidos', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(120_000);
  expect(process.env.SUPABASE_LOCAL).toBe('true');
  localEndpoint(baseURL, ['http:']);
  const api = localEndpoint(process.env.NEXT_PUBLIC_API_URL, ['http:']);
  const supabase = localEndpoint(process.env.NEXT_PUBLIC_SUPABASE_URL, ['http:']);
  const database = localEndpoint(process.env.DATABASE_URL, ['postgres:', 'postgresql:']);
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!key) throw new Error('Missing disposable Auth configuration');
  const db = new PrismaClient({ connectionString: database });
  const title = `Audiência série QA ${randomUUID().slice(0, 8)}`;
  const initial = Math.ceil(Date.now() / 60_000) * 60_000 + 2 * day;
  const startsAt = new Date(initial);
  const endsAt = new Date(initial + 60 * 60_000);

  await page.context().route('**/*', (route) => {
    const url = new URL(route.request().url());
    return ['http:', 'https:'].includes(url.protocol) && !loopback.has(url.hostname)
      ? route.abort('blockedbyclient')
      : route.continue();
  });

  const authorize = async (address: string) => {
    const sdk = createClient(supabase, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const result = await sdk.auth.signInWithPassword({
      email: address,
      password: syntheticPassword,
    });
    if (result.error || !result.data.session) throw new Error('Synthetic authentication failed');
    return result.data.session.access_token;
  };
  const request = (
    path: string,
    token: string,
    organizationId: string,
    method: 'PATCH' | 'POST',
    body?: object,
  ) =>
    fetch(`${api}${path}`, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Organization-Id': organizationId,
        'Content-Type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const navigate = () =>
    page
      .locator('#primary-navigation')
      .getByRole('button', { name: 'Agenda', exact: true })
      .click();
  const cards = (name: string) =>
    page.locator('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
  const pending = (eventId: string) =>
    db.notification.findMany({
      where: {
        organizationId: organizationA,
        status: 'PENDING',
        metadata: { path: ['eventId'], equals: eventId },
      },
      select: { id: true },
      orderBy: { id: 'asc' },
    });

  try {
    await page.goto('/');
    await page.getByLabel('E-mail').fill(email);
    await page.getByRole('textbox', { name: 'Senha' }).fill(syntheticPassword);
    await page.getByRole('button', { name: 'Entrar no sistema' }).click();
    await navigate();
    await page.getByRole('button', { name: 'Novo compromisso' }).click();
    await page.getByLabel('Nome do compromisso').fill(title);
    await page.getByRole('combobox', { name: 'Tipo de compromisso' }).selectOption('HEARING');
    await page.getByLabel('Início', { exact: true }).fill(startsAt.toISOString().slice(0, 16));
    await page.getByLabel('Fim', { exact: true }).fill(endsAt.toISOString().slice(0, 16));
    await page.getByRole('combobox', { name: 'Repetição', exact: true }).selectOption('DAILY');
    await page.getByRole('combobox', { name: 'Encerrar repetição' }).selectOption('COUNT');
    await page.getByRole('spinbutton', { name: 'Número de ocorrências', exact: true }).fill('3');
    await page.getByRole('button', { name: 'Criar evento' }).click();
    await expect(cards(title)).toHaveCount(3);
    const series = await db.calendarEvent.findFirstOrThrow({
      where: { organizationId: organizationA, title },
    });
    expect(series.recurrenceRule).toBe('FREQ=DAILY;COUNT=3');
    expect(await pending(series.id)).toHaveLength(9);

    const memberToken = await authorize(email);
    const foreignToken = await authorize('admin.horizonte@example.test');
    const path = `/calendar-events/${series.id}/series`;
    expect(
      (await request(path, foreignToken, organizationB, 'PATCH', { action: 'PAUSE' })).status,
    ).toBe(404);
    await cards(title).first().getByRole('button', { name: 'Pausar série' }).click();
    await expect(page.getByText('Série pausada.')).toBeVisible();
    const repeats = await Promise.all([
      request(path, memberToken, organizationA, 'PATCH', { action: 'PAUSE' }),
      request(path, memberToken, organizationA, 'PATCH', { action: 'PAUSE' }),
    ]);
    expect(repeats.map(({ status }) => status)).toEqual([200, 200]);
    expect(
      (await db.calendarEvent.findUniqueOrThrow({ where: { id: series.id } })).recurrenceState,
    ).toMatchObject({
      pauses: [{ from: expect.any(String) }],
    });
    expect(await pending(series.id)).toHaveLength(0);

    await page.reload();
    await navigate();
    await expect(cards(title).first()).toContainText('Em pausa');
    await cards(title).first().getByRole('button', { name: 'Retomar série' }).click();
    await expect(page.getByText('Série retomada.')).toBeVisible();
    await expect(cards(title).first()).toContainText('Agendada');
    const restoredAlerts = await pending(series.id);
    expect(restoredAlerts).toHaveLength(9);
    const scheduler = await Promise.all([
      request('/notifications/reconcile', memberToken, organizationA, 'POST'),
      request('/notifications/reconcile', memberToken, organizationA, 'POST'),
    ]);
    expect(scheduler.map(({ status }) => status)).toEqual([201, 201]);
    expect(await pending(series.id)).toEqual(restoredAlerts);

    const individualTitle = `${title} individual`;
    await cards(title).nth(1).getByRole('button', { name: 'Editar' }).click();
    await page.getByLabel('Nome do compromisso').fill(individualTitle);
    await page.getByRole('button', { name: 'Salvar evento' }).click();
    await expect(cards(individualTitle)).toHaveCount(1);
    await expect(cards(title)).toHaveCount(2);

    const followingTitle = `${title} futura`;
    await cards(title).last().getByRole('button', { name: 'Editar' }).click();
    await page.getByRole('combobox', { name: 'Aplicar alteração' }).selectOption('FOLLOWING');
    await page.getByLabel('Nome do compromisso').fill(followingTitle);
    await page.getByRole('button', { name: 'Salvar evento' }).click();
    await expect(cards(followingTitle)).toHaveCount(1);
    const following = await db.calendarEvent.findFirstOrThrow({
      where: { organizationId: organizationA, title: followingTitle },
    });
    expect(following.recurrenceRule).toBe('FREQ=DAILY;COUNT=1');

    await cards(followingTitle).getByRole('button', { name: 'Editar' }).click();
    await page.getByRole('combobox', { name: 'Situação' }).selectOption('CANCELLED');
    await page.getByRole('combobox', { name: 'Aplicar alteração' }).selectOption('FOLLOWING');
    await page.getByRole('button', { name: 'Salvar evento' }).click();
    await expect(cards(followingTitle)).toHaveCount(0);
    await expect(cards(individualTitle)).toHaveCount(1);
    expect(await pending(following.id)).toHaveLength(0);
  } finally {
    await db.$disconnect();
  }
});
