import { randomBytes, randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '@livio/db';
import { PDFDocument } from 'pdf-lib';

const organizationA = '10000000-0000-4000-8000-000000000001';
const organizationB = '20000000-0000-4000-8000-000000000001';
const syntheticSeedPassword = 'LocalOnly-ChangeMe-2026!';
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
const authOptions = { persistSession: false, autoRefreshToken: false };

function requireLoopback(value: string | undefined, protocols: string[]) {
  if (!value) throw new Error('Missing disposable environment URL');
  const url = new URL(value);
  if (!loopback.has(url.hostname) || !protocols.includes(url.protocol)) {
    throw new Error('Session acceptance requires a disposable loopback environment');
  }
  return url.href.replace(/\/$/, '');
}

test('revogação por vínculo nega sessão antiga e renovada e permite novo login', async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  expect(process.env.SUPABASE_LOCAL).toBe('true');
  const api = requireLoopback(process.env.NEXT_PUBLIC_API_URL, ['http:']);
  const supabase = requireLoopback(process.env.NEXT_PUBLIC_SUPABASE_URL, ['http:']);
  const database = requireLoopback(process.env.DATABASE_URL, ['postgres:', 'postgresql:']);
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!publicKey || !serviceKey) throw new Error('Missing disposable Auth configuration');
  const sdk = (token?: string) =>
    createClient(supabase, publicKey, {
      auth: authOptions,
      ...(token ? { global: { headers: { Authorization: `Bearer ${token}` } } } : {}),
    });
  const adminSdk = createClient(supabase, serviceKey, { auth: authOptions });
  const prisma = new PrismaClient({ connectionString: database });
  const request = (
    path: string,
    token: string,
    organizationId = organizationA,
    init?: RequestInit,
  ) => {
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${token}`);
    headers.set('X-Organization-Id', organizationId);
    return fetch(`${api}${path}`, {
      ...init,
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
  };
  const getSession = async (email: string, password: string) => {
    const result = await sdk().auth.signInWithPassword({ email, password });
    if (result.error || !result.data.session) throw new Error('Synthetic sign-in failed');
    return result.data.session;
  };
  const discover = async (token: string, selectedOrganization = organizationA) => {
    const response = await request('/auth/organizations', token, selectedOrganization);
    expect(response.status).toBe(200);
    const { items } = (await response.json()) as { items: Array<{ id: string; name: string }> };
    expect(items.every(({ name }) => name.length > 0)).toBe(true);
    return items.map(({ id }) => id).sort();
  };
  const email = `qa-revocation-${randomUUID()}@example.test`;
  const password = `Ficticio-1-${randomBytes(24).toString('hex')}`;
  const name = 'Usuário Sintético de Revogação';

  try {
    const lawyer = await prisma.role.findUniqueOrThrow({
      where: { organizationId_key: { organizationId: organizationA, key: 'lawyer' } },
    });
    const foreignClients = await prisma.permission.findFirstOrThrow({
      where: { organizationId: organizationB, resource: 'clients', action: 'view' },
    });
    const provision = await adminSdk.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name },
    });
    if (provision.error || !provision.data.user) throw new Error('Synthetic provisioning failed');
    const profileId = provision.data.user.id;
    const memberships = await prisma.$transaction(async (transaction) => {
      const foreignReader = await transaction.role.create({
        data: {
          organizationId: organizationB,
          key: `qa-reader-${randomUUID()}`,
          name: 'Leitura sintética de clientes',
          permissions: {
            create: { organizationId: organizationB, permissionId: foreignClients.id },
          },
        },
      });
      const rows = [];
      for (const { id: roleId, organizationId } of [lawyer, foreignReader]) {
        const user = await transaction.user.create({
          data: { authUserId: profileId, organizationId, email, fullName: name, status: 'ACTIVE' },
        });
        rows.push(
          await transaction.organizationMember.create({
            data: {
              profileId,
              organizationId,
              userId: user.id,
              status: 'ACTIVE',
              roles: { create: { organizationId, roleId } },
            },
          }),
        );
      }
      return rows;
    });
    const membershipA = memberships.find((row) => row.organizationId === organizationA)!;
    const session = await getSession(email, password);
    const admin = await getSession('admin.aurora@example.test', syntheticSeedPassword);
    const foreignAdmin = await getSession('admin.horizonte@example.test', syntheticSeedPassword);
    const oldAccessToken = session.access_token;
    expect((await request('/clients', oldAccessToken)).status).toBe(200);
    expect((await request('/clients', oldAccessToken, organizationB)).status).toBe(200);
    expect(await discover(oldAccessToken)).toEqual([organizationA, organizationB]);
    expect((await request('/auth/organizations', 'invalid-token')).status).toBe(401);

    const sample = await PDFDocument.create();
    sample.addPage().drawText('Fixture sintetica de revogacao');
    const upload = new FormData();
    upload.set('title', 'Fixture sintética de revogação');
    upload.set('visibility', 'INTERNAL');
    upload.set(
      'file',
      new Blob([new Uint8Array(await sample.save())], { type: 'application/pdf' }),
      'fixture.pdf',
    );
    const created = await request('/documents', oldAccessToken, organizationA, {
      method: 'POST',
      body: upload,
    });
    expect(created.status).toBe(201);
    const { id: documentId } = (await created.json()) as { id: string };
    const version = await prisma.documentVersion.findFirstOrThrow({
      where: { organizationId: organizationA, documentId },
    });
    const signedLinkPath = `/documents/${documentId}/download-url`;
    const download = await request(signedLinkPath, oldAccessToken);
    expect(download.status).toBe(200);
    const previousSignedUrl = requireLoopback(((await download.json()) as { url: string }).url, [
      'http:',
    ]);
    const oldSdk = sdk(oldAccessToken);
    expect(
      (await oldSdk.storage.from('legal-documents').download(version.storageKey)).error,
    ).toBeNull();

    const changeStatus = (token: string, status: 'SUSPENDED' | 'ACTIVE', org = organizationA) =>
      request(`/admin/users/${membershipA.userId}/status`, token, org, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
    expect((await changeStatus(foreignAdmin.access_token, 'SUSPENDED', organizationB)).status).toBe(
      404,
    );
    expect((await request('/clients', oldAccessToken)).status).toBe(200);
    const suspensions = await Promise.all([
      changeStatus(admin.access_token, 'SUSPENDED'),
      changeStatus(admin.access_token, 'SUSPENDED'),
    ]);
    expect(suspensions.map((response) => response.status)).toEqual([200, 200]);
    expect((await request('/clients', oldAccessToken)).status).toBe(401);
    expect((await request('/clients', oldAccessToken, organizationB)).status).toBe(200);
    expect((await changeStatus(admin.access_token, 'ACTIVE')).status).toBe(200);
    expect((await request('/clients', oldAccessToken)).status).toBe(401);
    expect((await request(signedLinkPath, oldAccessToken)).status).toBe(401);
    expect(await discover(oldAccessToken)).toEqual([organizationB]);
    const oldMemberships = await oldSdk
      .from('organization_members')
      .select('organization_id')
      .eq('profile_id', profileId);
    expect(oldMemberships.error).toBeNull();
    expect(oldMemberships.data).toEqual([{ organization_id: organizationB }]);
    const oldDocument = await oldSdk.from('documents').select('id').eq('id', documentId);
    expect(oldDocument.error).toBeNull();
    expect(oldDocument.data).toEqual([]);
    expect(
      (await oldSdk.storage.from('legal-documents').download(version.storageKey)).error,
    ).not.toBeNull();

    // Auth is global. An old refresh may still serve the active second office.
    const refreshed = await sdk().auth.refreshSession({ refresh_token: session.refresh_token });
    if (refreshed.error || !refreshed.data.session) throw new Error('Synthetic refresh failed');
    const renewed = refreshed.data.session.access_token;
    expect((await request('/clients', renewed)).status).toBe(401);
    expect((await request('/clients', renewed, organizationB)).status).toBe(200);
    expect(await discover(renewed)).toEqual([organizationB]);
    expect(
      (await sdk(renewed).storage.from('legal-documents').download(version.storageKey)).error,
    ).not.toBeNull();
    expect(
      (await fetch(previousSignedUrl, { redirect: 'error', signal: AbortSignal.timeout(15_000) }))
        .status,
    ).toBe(200);

    const fresh = await getSession(email, password);
    expect((await request('/clients', fresh.access_token)).status).toBe(200);
    expect((await request(signedLinkPath, fresh.access_token)).status).toBe(200);
    expect(await discover(fresh.access_token)).toEqual([organizationA, organizationB]);
    expect(
      (await sdk(fresh.access_token).storage.from('legal-documents').download(version.storageKey))
        .error,
    ).toBeNull();

    const adminRole = await prisma.role.findUniqueOrThrow({
      where: { organizationId_key: { organizationId: organizationA, key: 'administrator' } },
    });
    const who = async () => {
      const response = await request('/auth/me', fresh.access_token);
      expect(response.status).toBe(200);
      return ((await response.json()) as { user: { isAdministrator: boolean } }).user
        .isAdministrator;
    };
    expect(await who()).toBe(false);
    const roleUpdate = await request(
      `/admin/users/${membershipA.userId}/roles`,
      admin.access_token,
      organizationA,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleIds: [adminRole.id] }),
      },
    );
    expect(roleUpdate.status).toBe(200);
    expect(await who()).toBe(true);
    expect((await request('/auth/me', renewed)).status).toBe(401);

    await page.context().route('**/*', async (route) => {
      if (loopback.has(new URL(route.request().url()).hostname)) await route.continue();
      else await route.abort('blockedbyclient');
    });
    await page.goto('/');
    await page.getByLabel('E-mail').fill(email);
    await page.getByRole('textbox', { name: 'Senha' }).fill(password);
    await page.getByRole('button', { name: 'Entrar no sistema' }).click();
    await expect(page.getByRole('heading', { name: 'Escolha a organização' })).toBeVisible();
    await page
      .getByRole('combobox', { name: 'Organização', exact: true })
      .selectOption(organizationA);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.locator('#primary-navigation')).toBeVisible();
    await page.getByLabel('Trocar organização').selectOption(organizationB);
    await expect(page.getByLabel('Trocar organização')).toHaveValue(organizationB);
    await expect(page.getByRole('button', { name: 'Usuários e permissões' })).toHaveCount(0);
    await info.attach('session-revocation-summary', {
      contentType: 'application/json',
      body: JSON.stringify({
        previousSession: 'DENIED',
        refreshedSessionForRevokedMembership: 'DENIED',
        otherMembership: 'ALLOWED',
        freshLogin: 'ALLOWED',
        directPostgrestAndStorage: 'DENIED',
        previouslySignedLinkBeforeExpiry: 'STILL_VALID',
        organizationDiscoveryAfterRevocation: 'ACTIVE_MEMBERSHIP_ONLY',
        browserOrganizationSwitch: 'ALLOWED',
      }),
    });
  } finally {
    await prisma.$disconnect();
  }
});
