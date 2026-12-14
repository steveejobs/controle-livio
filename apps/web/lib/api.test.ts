import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('./supabase/client', () => ({
  createSupabaseBrowserClient: () => ({ auth }),
}));

describe('authenticated API client', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.restoreAllMocks();
    process.env.NEXT_PUBLIC_API_URL = 'https://api.example.test/v1';
    auth.getSession.mockResolvedValue({
      data: { session: { access_token: 'access-token-for-test' } },
    });
    vi.stubGlobal('window', {
      localStorage: {
        getItem: vi.fn(() => 'organization-for-test'),
        removeItem: vi.fn(),
      },
    });
  });

  it('does not cache a malformed successful response or disguise it as an empty list', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('<html>unavailable</html>', { status: 200 }))
      .mockResolvedValueOnce(new Response('{"items":[]}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { api } = await import('./api');
    await expect(api('/clients')).rejects.toMatchObject({ status: 502 });
    await expect(api('/clients')).resolves.toEqual({ items: [] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('explicit no-store retries perform a fresh read instead of returning the cached result', async () => {
    let version = 0;
    const fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ version: ++version }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { api } = await import('./api');
    await expect(api('/clients')).resolves.toEqual({ version: 1 });
    await expect(api('/clients', { cache: 'no-store' })).resolves.toEqual({ version: 2 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('sends the access token and selected organization', async () => {
    const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
      async () =>
        new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { api } = await import('./api');

    await expect(api('/clients')).resolves.toEqual({ items: [] });
    const [, init] = fetchMock.mock.calls[0]!;
    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toBe('Bearer access-token-for-test');
    expect(headers.get('X-Organization-Id')).toBe('organization-for-test');
  });

  it('pina a organização resolvida e invalida leituras do contexto anterior', async () => {
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const organization = new Headers(init.headers).get('X-Organization-Id');
      return new Response(JSON.stringify({ organization }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { api, pinOrganization } = await import('./api');

    await expect(api('/clients')).resolves.toEqual({ organization: 'organization-for-test' });
    pinOrganization('office-a');
    window.localStorage.getItem = vi.fn(() => 'other-tab-office');
    await expect(api('/clients')).resolves.toEqual({ organization: 'office-a' });
    await expect(api('/clients')).resolves.toEqual({ organization: 'office-a' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('registra a próxima escolha sem mudar o destino de operações no documento atual', async () => {
    const pendingSelection = new Map<string, string>();
    const reload = vi.fn();
    const storage = {
      getItem: (key: string) => pendingSelection.get(key) ?? null,
      setItem: (key: string, value: string) => pendingSelection.set(key, value),
      removeItem: (key: string) => pendingSelection.delete(key),
    };
    Object.assign(window, { sessionStorage: storage, location: { reload } });
    auth.getSession.mockResolvedValue({
      data: { session: { access_token: 'access-token-for-test' } },
    });
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      const organization = new Headers(init.headers).get('X-Organization-Id');
      return new Response(JSON.stringify({ organization }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { api, reloadForOrganization, pinOrganization } = await import('./api');
    pinOrganization('office-a');
    const pendingWrite = api('/clients', { method: 'POST', body: '{}' });
    reloadForOrganization('office-b');
    expect(reload).toHaveBeenCalledOnce();
    await expect(pendingWrite).resolves.toEqual({ organization: 'office-a' });
    await expect(api('/clients')).resolves.toEqual({ organization: 'office-a' });

    vi.resetModules();
    const newDocument = await import('./api');
    await expect(newDocument.api('/clients')).resolves.toEqual({ organization: 'office-b' });
    expect(newDocument.consumeOrganizationChange('office-a')).toBe(false);
    expect(newDocument.consumeOrganizationChange('office-b')).toBe(true);
    expect(newDocument.consumeOrganizationChange('office-b')).toBe(false);
  });

  it('consulta a descoberta de organização sempre sem cache do app e do navegador', async () => {
    const fetchMock = vi.fn(async () => new Response('{"items":[]}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { api } = await import('./api');

    await api('/auth/organizations');
    await api('/auth/organizations');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        cache: 'no-store',
      }),
    );
  });

  it('reaproveita leituras brevemente e invalida o cache após uma escrita', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { api } = await import('./api');

    await api('/clients');
    await api('/clients');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await api('/clients', { method: 'POST', body: JSON.stringify({ name: 'Novo' }) });
    await api('/clients');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('preserva leituras ao registrar eventos de navegação e visualização', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ items: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { api } = await import('./api');

    await api('/clients');
    await api('/audit-logs/module-views', {
      method: 'POST',
      body: JSON.stringify({ module: 'clients' }),
    });
    await api('/clients');
    await api('/audit-logs/client-views', {
      method: 'POST',
      body: JSON.stringify({ clientId: 'synthetic-client' }),
    });
    await api('/clients');

    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('compartilha leituras simultâneas sem cancelar os outros consumidores', async () => {
    let complete!: (response: Response) => void;
    const fetchMock = vi.fn().mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          complete = resolve;
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { api } = await import('./api');
    const firstController = new AbortController();
    const secondController = new AbortController();

    const first = api('/clients', {}, firstController.signal);
    const second = api('/clients', {}, secondController.signal);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));

    firstController.abort();
    await expect(first).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock.mock.calls[0]?.[1]?.signal.aborted).toBe(false);

    complete(new Response(JSON.stringify({ items: [{ id: 'client-a' }] }), { status: 200 }));
    await expect(second).resolves.toEqual({ items: [{ id: 'client-a' }] });
    await expect(api('/clients')).resolves.toEqual({ items: [{ id: 'client-a' }] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('não reutiliza uma leitura iniciada antes de uma escrita', async () => {
    let finishOldRead!: (response: Response) => void;
    const fetchMock = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      if (init.method === 'POST') return Promise.resolve(new Response('{}', { status: 200 }));
      if (fetchMock.mock.calls.length === 1) {
        return new Promise<Response>((resolve) => {
          finishOldRead = resolve;
        });
      }
      return Promise.resolve(new Response(JSON.stringify({ items: ['atual'] }), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);
    const { api } = await import('./api');

    const oldRead = api('/clients');
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    await api('/clients', { method: 'POST', body: '{}' });
    await expect(api('/clients')).resolves.toEqual({ items: ['atual'] });
    finishOldRead(new Response(JSON.stringify({ items: ['antigo'] }), { status: 200 }));
    await expect(oldRead).resolves.toEqual({ items: ['antigo'] });
    await expect(api('/clients')).resolves.toEqual({ items: ['atual'] });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('cancela o transporte quando todos os leitores saem e permite nova tentativa', async () => {
    const fetchMock = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      if (fetchMock.mock.calls.length > 1) {
        return Promise.resolve(new Response(JSON.stringify({ items: ['novo'] }), { status: 200 }));
      }
      return new Promise<Response>((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => {
          reject(new DOMException('Requisição cancelada', 'AbortError'));
        });
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    const { api } = await import('./api');
    const controller = new AbortController();

    const pending = api('/clients', {}, controller.signal);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock.mock.calls[0]?.[1]?.signal.aborted).toBe(true);
    await expect(api('/clients')).resolves.toEqual({ items: ['novo'] });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('downloads a protected CSV through the authenticated client', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('\uFEFFname\r\nGabriel', {
        status: 200,
        headers: { 'Content-Type': 'text/csv; charset=utf-8' },
      }),
    );
    const click = vi.fn();
    const remove = vi.fn();
    const append = vi.fn();
    const link = { href: '', download: '', rel: '', hidden: false, click, remove };
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('document', { createElement: vi.fn(() => link), body: { append } });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:report');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const { downloadApiFile } = await import('./api');

    vi.useFakeTimers();
    try {
      await downloadApiFile('/reports/aging/export.csv', 'livio-aging.csv');
      expect(append).toHaveBeenCalledWith(link);
      expect(click).toHaveBeenCalledOnce();
      expect(link.download).toBe('livio-aging.csv');
      expect(revoke).not.toHaveBeenCalled();
      expect(remove).not.toHaveBeenCalled();
      await vi.runAllTimersAsync();
      expect(remove).toHaveBeenCalledOnce();
      expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:report');
      const [, init] = fetchMock.mock.calls[0]!;
      expect(new Headers(init.headers).get('Authorization')).toBe('Bearer access-token-for-test');
    } finally {
      vi.useRealTimers();
    }
  });
  it('releases the temporary link and blob if the browser refuses the download click', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('synthetic csv', { status: 200 })),
    );
    const remove = vi.fn();
    const link = {
      href: '',
      download: '',
      rel: '',
      hidden: false,
      remove,
      click: () => {
        throw new Error('Download unavailable');
      },
    };
    vi.stubGlobal('document', { createElement: () => link, body: { append: vi.fn() } });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:failed-report');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const { downloadApiFile } = await import('./api');
    await expect(downloadApiFile('/reports/aging/export.csv', 'report.csv')).rejects.toThrow(
      'Download unavailable',
    );
    expect(remove).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:failed-report');
  });
});
