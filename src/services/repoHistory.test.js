import { describe, it, expect, vi, beforeEach } from 'vitest';

const { fetchRepository, history, tokens } = vi.hoisted(() => ({ fetchRepository: vi.fn(), history: vi.fn(), tokens: { has: false } }));
vi.mock('./providers/index.js', () => ({ getProvider: () => ({ fetchRepository }) }));
vi.mock('./analytics.js', () => ({ default: { getMergedHistory: history } }));
vi.mock('./tokens.js', async (original) => ({ ...(await original()), hasToken: () => tokens.has }));

import { fetchTimelineRows, resolveBenchmarkRepo } from './repoHistory.js';
import { parseRepoRef } from '../utils/repoRef.js';

const github = parseRepoRef('facebook/react').ref;
const gitlab = parseRepoRef('gitlab.com/g/sub/p').ref;

beforeEach(() => {
  tokens.has = false;
  fetchRepository.mockReset();
  history.mockReset().mockImplementation(async (names) => names.filter(Boolean).map((n) => ({ n })));
});

describe('fetchTimelineRows', () => {
  it('reads the history of the platform and host of the ref, subgroups included', async () => {
    fetchRepository.mockResolvedValue({ private: false, full_name: 'g/sub/p' });
    expect(await fetchTimelineRows(gitlab)).toEqual([{ n: 'g/sub/p' }]);
    expect(fetchRepository).toHaveBeenCalledWith('g/sub', 'p');
    expect(history.mock.calls).toEqual([[['g/sub/p', null], gitlab]]);
  });

  it('a renamed repository also gets the rows of its canonical name', async () => {
    fetchRepository.mockResolvedValue({ private: false, full_name: 'react/react' });
    expect(await fetchTimelineRows(github)).toEqual([{ n: 'facebook/react' }, { n: 'react/react' }]);
  });

  it.each([
    ['private', async () => ({ private: true, full_name: 'x/y' })],
    ['visibility not reported', async () => ({ private: null, full_name: 'x/y' })],
    ['unsafe name', async () => ({ private: false, full_name: '../x' })],
    ['failure', async () => { throw new Error('404'); }],
    ['no answer in time', () => new Promise(() => {})],
  ])('canonical name skipped: %s', async (_name, lookup) => {
    fetchRepository.mockImplementation(lookup);
    expect(await fetchTimelineRows(github, 'old/name', { timeoutMs: 5 })).toEqual([{ n: 'facebook/react' }, { n: 'old/name' }]);
  });

  it('an unreadable history is an error', async () => {
    fetchRepository.mockResolvedValue({ private: false, full_name: 'facebook/react' });
    history.mockRejectedValue(new Error('HISTORY_UNAVAILABLE'));
    await expect(fetchTimelineRows(github)).rejects.toThrow('HISTORY_UNAVAILABLE');
  });
});

describe('resolveBenchmarkRepo', () => {
  it('GitHub keeps owner/repo; the typed name before a rename becomes an alias', async () => {
    fetchRepository.mockResolvedValue({ private: false, full_name: 'react/react' });
    expect((await resolveBenchmarkRepo('facebook/react')).repo).toMatchObject({ fullName: 'react/react', aliases: ['facebook/react'], ref: { provider: 'github', path: 'react/react' } });
  });

  it('GitLab carries its host in the name, so it never collides with a GitHub repository', async () => {
    fetchRepository.mockResolvedValue({ private: false, full_name: 'G/sub/p' });
    expect((await resolveBenchmarkRepo('https://gitlab.com/g/sub/p/-/tree/main')).repo).toMatchObject({ fullName: 'gitlab.com/G/sub/p', aliases: [], ref: { provider: 'gitlab', host: 'gitlab.com', path: 'G/sub/p' } });
  });

  it.each([
    ['react', 'errors.repoInputInvalid'],
    ['g/sub/p', 'errors.repoHostRequired'],
    ['evil.example/g/p', 'errors.repoHostNotAllowed'],
  ])('%s is refused before any request', async (input, key) => {
    expect((await resolveBenchmarkRepo(input)).error.key).toBe(key);
    expect(fetchRepository).not.toHaveBeenCalled();
  });

  it.each([
    ['private (or internal)', { private: true, full_name: 'g/p' }, 'errors.privateRepo'],
    ['visibility not reported', { private: null, full_name: 'g/p' }, 'errors.visibilityUnknown'],
    ['no answer', null, 'errors.visibilityUnknown'],
    ['unsafe name', { private: false, full_name: '../p' }, 'errors.repoInputInvalid'],
  ])('fails closed: %s', async (_name, info, key) => {
    fetchRepository.mockResolvedValue(info);
    expect(await resolveBenchmarkRepo('gitlab.com/g/p')).toEqual({ error: { key, options: { host: 'gitlab.com' }, provider: 'gitlab' } });
  });

  it.each([
    [{ code: 'TOKEN_REJECTED' }, false, 'errors.tokenRejected'],
    [{ code: 'NOT_FOUND' }, false, 'errors.repoNotFoundGitlab'],
    [{ code: 'NOT_FOUND' }, true, 'errors.repoNotFoundGitlabToken'],
    [{ code: 'RATE_LIMITED', host: 'gitlab.com' }, false, 'errors.rateLimited'],
    [{}, false, 'errors.privacyCheckFailed'],
  ])('request error %j (token: %s) → %s', async (error, has, key) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    tokens.has = has;
    fetchRepository.mockRejectedValue(Object.assign(new Error('x'), error));
    expect((await resolveBenchmarkRepo('gitlab.com/g/p', { baseDelay: 1 })).error.key).toBe(key);
  });
});
