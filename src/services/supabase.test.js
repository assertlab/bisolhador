import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The client captures fetch and the env when the module loads, so each test imports it fresh
async function clientFor(url, response) {
  const fetchMock = vi.fn(async () => response);
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('VITE_SUPABASE_URL', url);
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
  const { supabase } = await import('./supabase.js');
  return { supabase, fetchMock };
}

beforeEach(() => vi.resetModules());

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('supabase client', () => {
  // Same request supabase-js sent (compared before it was removed, v3.31.5)
  it.each(['https://x.supabase.co', 'https://x.supabase.co/'])('calls an RPC as anon on %s', async (url) => {
    const { supabase, fetchMock } = await clientFor(url, new Response('42', { status: 200 }));
    const { data, error } = await supabase.rpc('registrar_busca', { p_repo_name: 'o/r' });

    expect({ data, error }).toEqual({ data: 42, error: null });
    const [requestUrl, init] = fetchMock.mock.calls[0];
    expect(String(requestUrl)).toBe('https://x.supabase.co/rest/v1/rpc/registrar_busca');
    expect(init).toMatchObject({ method: 'POST', body: '{"p_repo_name":"o/r"}' });
    expect(Object.fromEntries(new Headers(init.headers))).toMatchObject({
      apikey: 'anon-key',
      authorization: 'Bearer anon-key',
      'content-profile': 'public',
      'content-type': 'application/json',
    });
  });

  it('returns the database error (RAISE EXCEPTION) instead of throwing', async () => {
    const { supabase } = await clientFor('https://x.supabase.co', new Response('{"message":"too large","code":"P0001"}', { status: 400 }));
    const { data, error } = await supabase.rpc('registrar_busca', {});
    expect(data).toBeNull();
    expect(error).toMatchObject({ message: 'too large', code: 'P0001' });
  });
});
