import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// GA must go off before the name of a repository that may be private reaches the URL (?q=):
// GA4 enhanced measurement would send it (history page views, site search on `q`).
const { tokens } = vi.hoisted(() => ({ tokens: new Set() }));
vi.mock('react-ga4', () => ({ default: { initialize: vi.fn(), gtag: vi.fn(), send: vi.fn(), event: vi.fn() } }));
vi.mock('./supabase.js', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('./tokens.js', () => ({ hasToken: (ref) => tokens.has(ref.provider === 'github' ? 'github' : ref.host) }));

import ReactGA from 'react-ga4';
import analytics, { searchMayBePrivate } from './analytics.js';
import { supabase } from './supabase.js';

const GA_ID = 'G-TEST';
const flag = () => window[`ga-disable-${GA_ID}`];

beforeEach(() => {
  tokens.clear();
  vi.stubEnv('VITE_GA_ID', GA_ID);
  vi.stubGlobal('window', { location: { origin: 'https://bisolhador.assertlab.com', pathname: '/', search: '' } });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('searchMayBePrivate', () => {
  it('only with a token for that platform and host (without one, a private repository answers 404)', () => {
    expect(searchMayBePrivate('o/r')).toBe(false);
    tokens.add('github');
    expect(searchMayBePrivate('o/r')).toBe(true);
    expect(searchMayBePrivate('https://github.com/o/r')).toBe(true);
    expect(searchMayBePrivate('gitlab.com/g/p')).toBe(false); // the GitHub token doesn't reach GitLab
    tokens.add('gitlab.com');
    expect(searchMayBePrivate('gitlab.com/g/sub/p')).toBe(true);
  });

  it('invalid or empty input is never "private" (it is refused before any request)', () => {
    tokens.add('github');
    for (const input of [null, undefined, '', 'x', 'a/b/c']) expect(searchMayBePrivate(input)).toBe(false);
  });
});

describe('GA switched off for a possibly private search', () => {
  it('disableIfPrivateSearch: off with a token, untouched without one', () => {
    analytics.disableIfPrivateSearch('o/r');
    expect(flag()).toBeUndefined();
    tokens.add('github');
    analytics.disableIfPrivateSearch('o/r');
    expect(flag()).toBe(true);
  });

  it('initialize: a Dashboard link opened directly (/?q=…) with a token turns GA off before anything is sent', () => {
    tokens.add('github');
    window.location.search = '?q=o%2Fr';
    analytics.initialize();
    expect(flag()).toBe(true);
  });

  it('initialize: a public-only visit keeps GA', () => {
    window.location.search = '?q=o%2Fr';
    analytics.initialize();
    expect(flag()).toBeUndefined();
  });

  it('once off, page views are not sent for the rest of the session', async () => {
    const ReactGA = (await import('react-ga4')).default;
    ReactGA.send.mockClear();
    analytics.disable();
    analytics.trackPageView('/ranking');
    expect(ReactGA.send).not.toHaveBeenCalled();
  });
});

describe('Timeline address (the name is in the path)', () => {
  it.each([
    ['/timeline/gitlab.com/g/sub/p', 'gitlab.com', true],
    ['/timeline/o/r?alias=a/b', 'github', true],
    ['/timeline/o/r', 'gitlab.com', false],
    ['/ranking', 'github', false],
  ])('%s with a token for %s → GA off: %s', (path, token, off) => {
    tokens.add(token);
    analytics.trackPageView(path);
    expect(Boolean(flag())).toBe(off);
  });

  it('the hit carries /timeline, never the name', () => {
    ReactGA.send.mockClear();
    analytics.trackPageView('/timeline/o/r?alias=a/b');
    expect(ReactGA.send).toHaveBeenCalledWith({ hitType: 'pageview', page: '/timeline', location: 'https://bisolhador.assertlab.com/timeline' });
  });

  it('opened directly: off before the first hit', () => {
    tokens.add('gitlab.com');
    window.location.pathname = '/timeline/gitlab.com/g/p';
    analytics.initialize();
    expect(flag()).toBe(true);
  });
});

describe('repository history', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon-key');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    supabase.rpc.mockReset();
  });

  it('reads the summary RPC, once per name whatever the case', async () => {
    supabase.rpc.mockResolvedValue({ data: [{ id: 1 }], error: null });
    expect(await analytics.getMergedHistory(['Facebook/React', 'facebook/react', 'react/react'], { provider: 'github', host: 'github.com' })).toEqual([{ id: 1 }, { id: 1 }]);
    expect(supabase.rpc.mock.calls).toEqual([
      ['get_repo_history_summary', { p_repo_name: 'facebook/react', p_provider: 'github', p_host: 'github.com' }],
      ['get_repo_history_summary', { p_repo_name: 'react/react', p_provider: 'github', p_host: 'github.com' }],
    ]);
  });

  it('every lookup failed → error, not "no history"', async () => {
    supabase.rpc.mockResolvedValue({ data: null, error: { message: 'canceling statement due to statement timeout' } });
    await expect(analytics.getMergedHistory(['o/r'], { provider: 'github', host: 'github.com' })).rejects.toThrow('HISTORY_UNAVAILABLE');
  });
});
