import { describe, it, expect, vi } from 'vitest';

vi.mock('../services/analytics.js', () => ({ default: {} }));
const { toRepoData } = await import('./useSnapshot.js');

const row = (extra, report = {}) => ({ id: 1, repo_name: 'g/sub/p', created_at: '2026-12-31T00:00:00Z', full_report: { fullName: 'g/sub/p', url: 'https://evil.example/x', ...report }, ...extra });

describe('toRepoData: platform of a saved analysis', () => {
  it('GitLab: name, platform and link come from the checked columns, not from the report', () => {
    expect(toRepoData(row({ provider: 'gitlab', host: 'gitlab.com' }, { provider: 'github' })))
      .toMatchObject({ provider: 'gitlab', host: 'gitlab.com', fullName: 'g/sub/p', url: 'https://gitlab.com/g/sub/p' });
  });

  it.each([['a host outside this build', { host: 'git.evil.example' }], ['an unsafe path', { host: 'gitlab.com', repo_name: '../x' }]])('GitLab: %s is refused', (_name, extra) => {
    expect(() => toRepoData(row({ provider: 'gitlab', ...extra }))).toThrow();
  });

  it('GitHub: rows and reports from before the platform columns still open', () => {
    const old = { id: 2, repo_name: 'a/b', stars: 5, created_at: '2025-12-01T00:00:00Z', full_report: null };
    expect(toRepoData(old)).toMatchObject({ fullName: 'a/b', isSnapshot: true });
    expect(toRepoData({ ...old, provider: 'github', host: 'github.com', full_report: { fullName: 'c/d', provider: 'gitlab', host: 'x', url: 'https://evil.example/login' } }))
      .toMatchObject({ provider: 'github', host: 'github.com', fullName: 'a/b', url: 'https://github.com/a/b' });
    expect(toRepoData({ ...old, repo_name: 'x', full_report: { url: 'https://evil.example' } }).url).toBeNull();
  });
});
