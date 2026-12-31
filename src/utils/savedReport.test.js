import { describe, it, expect } from 'vitest';
import { toSavedReport, nameSavedPeople } from './savedReport.js';

const commit = (name, email, message = 'fix: y') => ({
  sha: 's', html_url: 'https://x/c/s', node_id: 'n', parents: [],
  commit: { message, author: { name, email, date: '2026-12-01T00:00:00Z' }, committer: { name, email } },
  author: { login: 'ana', avatar_url: 'https://a/1', events_url: 'https://e' },
});
const report = (provider) => ({
  provider,
  description: 'Contato: turma@cin.ufpe.br',
  contributors: [{ login: 'Ana', commits: 3 }, { login: 'Bia', commits: 1 }],
  busFactor: { level: 'critical', topContributor: 'Ana', percentage: 75 },
  busFactorAnalysis: { window: 'recent', keyDevelopers: [{ login: 'Ana', commits: 3 }] },
  recentCommits: [commit('Bia', 'bia@x.org', 'chore: bump vite@8.0.1\n\nCo-Authored-By: Claude <noreply@anthropic.com>'), commit('Caio', 'caio@users.noreply.github.com')],
  recentPRs: [{ number: 2, title: 'Avisar ana@x.org', html_url: 'https://x/2', state: 'open', created_at: 'd', merged_at: null, user: { login: 'ana' }, head: { repo: {} } }],
});

describe('toSavedReport', () => {
  it.each(['github', 'gitlab'])('%s: no e-mail address, only the commit and PR fields a snapshot shows', (provider) => {
    const live = report(provider);
    const before = structuredClone(live);
    const saved = toSavedReport(live);
    expect(live).toEqual(before);
    expect(JSON.stringify(saved)).not.toMatch(/@(?!8\.0\.1)/);
    expect(saved.description).toBe('Contato: [e-mail]');
    expect(saved.recentCommits[0].commit.message).toBe('chore: bump vite@8.0.1');
    expect(Object.keys(saved.recentCommits[0])).toEqual(['sha', 'html_url', 'commit', 'author']);
    expect(saved.recentPRs).toEqual([{ number: 2, title: 'Avisar [e-mail]', html_url: 'https://x/2', state: 'open', created_at: 'd', merged_at: null }]);
  });

  it('GitHub keeps the accounts', () => {
    const saved = toSavedReport(report('github'));
    expect(saved.contributors[0].login).toBe('Ana');
    expect(saved.recentCommits[0]).toMatchObject({ author: { login: 'ana', avatar_url: 'https://a/1' }, commit: { author: { name: 'Bia' } } });
  });

  it('GitLab numbers people, the same number everywhere, contributors first', () => {
    const saved = toSavedReport(report('gitlab'));
    expect(saved.contributors.map((c) => c.login)).toEqual(['person:1', 'person:2']);
    expect(saved.busFactor).toEqual({ level: 'critical', topContributor: 'person:1', percentage: 75 });
    expect(saved.busFactorAnalysis.keyDevelopers).toEqual([{ login: 'person:1', commits: 3 }]);
    expect(saved.recentCommits.map((c) => c.commit.author.name)).toEqual(['person:2', 'person:3']);
  });

  it('what was not measured stays null', () => {
    const saved = toSavedReport({ provider: 'gitlab', contributors: null, busFactor: { level: 'unavailable' }, busFactorAnalysis: {}, recentCommits: null, recentPRs: [] });
    expect(saved).toEqual({ provider: 'gitlab', contributors: null, busFactor: { level: 'unavailable' }, busFactorAnalysis: {}, recentCommits: null, recentPRs: [] });
  });
});

describe('nameSavedPeople', () => {
  const t = (key, { n }) => `${key} ${n}`;
  it('shows GitLab placeholders in the page language and leaves GitHub alone', () => {
    expect(nameSavedPeople(toSavedReport(report('gitlab')), t).contributors[1].login).toBe('people.anonymous 2');
    const github = report('github');
    expect(nameSavedPeople(github, t)).toBe(github);
    expect(nameSavedPeople(null, t)).toBeNull();
  });
});
