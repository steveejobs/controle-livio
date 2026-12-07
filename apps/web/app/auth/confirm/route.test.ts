import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GET } from './route';

vi.mock('../../../lib/supabase/server', () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      exchangeCodeForSession: async () => ({
        data: { session: { access_token: 'synthetic-auth-token' } },
      }),
    },
  }),
}));

const deploymentHost = 'livio-web-private-preview.vercel.app';

beforeEach(() => {
  vi.stubEnv('VERCEL_ENV', 'preview');
  vi.stubEnv('VERCEL_URL', deploymentHost);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('records confirmed access through the protected web origin using the request cookie', async () => {
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal('fetch', fetch);
  const origin = `https://${deploymentHost}`;
  const response = await GET(
    new NextRequest(`${origin}/auth/confirm?code=synthetic-code`, {
      headers: { cookie: 'synthetic-vercel-cookie=fixture' },
    }),
  );
  expect(response.headers.get('location')).toBe(`${origin}/`);
  expect(fetch).toHaveBeenCalledExactlyOnceWith(
    `${origin}/v1/auth/access`,
    expect.objectContaining({
      method: 'POST',
      redirect: 'error',
      headers: {
        Authorization: 'Bearer synthetic-auth-token',
        Cookie: 'synthetic-vercel-cookie=fixture',
        'Idempotency-Key': expect.any(String),
      },
    }),
  );
});

it('keeps the session redirect without forwarding credentials to another origin', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const response = await GET(
    new NextRequest('https://foreign.example/auth/confirm?code=synthetic-code', {
      headers: { cookie: 'synthetic-vercel-cookie=fixture' },
    }),
  );
  expect(response.status).toBe(307);
  expect(fetch).not.toHaveBeenCalled();
});
