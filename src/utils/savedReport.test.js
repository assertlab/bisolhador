import { describe, it, expect } from 'vitest';
import { toSavedReport, nameSavedPeople, withCheckedLinks, savedPersonName } from './savedReport.js';

const commit = (name, email, message = 'fix: y') => ({
  sha: 's', html_url: 'https://x/c/s', node_id: 'n', parents: [],
  commit: { message, author: { name, email, date: '2026-12-01T00:00:00Z' }, committer: { name, email } },
  author: { login: 'ana', avatar_url: 'https://a/1', events_url: 'https://e' },
});
const report = (provider) => ({
  provider,
  description: 'Contato: turma@cin.ufpe.br',
  contributors: [{ key: 'ana@x.org', login: 'Ana', commits: 3 }, { key: 'bia@x.org', login: 'Bia', commits: 1 }],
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

  it.each(['josé@ufpe.br', 'joão@cin.ufpe.br', 'andré@exemplo.com.br', 'x@exämple.com', 'A.B+c@X.ORG'])('accents and capitals: %s', (email) => {
    expect(toSavedReport({ provider: 'github', description: `por ${email}, ok` }).description).toBe('por [e-mail], ok');
  });

  it('GitLab matches commits by e-mail, not by name, and keeps the bots', () => {
    const saved = toSavedReport({
      ...report('gitlab'),
      contributors: [{ key: 'a@x.org', login: 'user' }, { key: 'b@x.org', login: 'user' }],
      recentCommits: [commit('ana', 'A@x.org'), commit('user', 'b@x.org'), commit('renovate[bot]', 'r@x.org'), commit(null, null)],
    });
    expect(saved.contributors).toEqual([{ login: 'person:1' }, { login: 'person:2' }]);
    expect(saved.recentCommits.map((c) => c.commit.author.name)).toEqual(['person:1', 'person:2', 'renovate[bot]', null]);
  });

  it('a huge commit title or description does not hang the page', () => {
    const huge = 'a'.repeat(1_000_000);
    const start = performance.now();
    const saved = toSavedReport({ provider: 'github', description: `${huge}@`, recentCommits: [commit('A', 'a@x.org', huge)], recentPRs: [] });
    expect(performance.now() - start).toBeLessThan(2000);
    expect(saved.recentCommits[0].commit.message).toHaveLength(300);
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

describe('withCheckedLinks', () => {
  it("keeps only links to the project's own platform", () => {
    const links = ['https://gitlab.com/g/p/-/commit/1', 'https://gitlab.com.evil.example/x', 'https://evil.example/', 'javascript:alert(1)', undefined];
    const out = withCheckedLinks({ recentCommits: links.map((html_url) => ({ html_url })), recentPRs: null }, 'gitlab.com');
    expect(out.recentCommits.map((c) => c.html_url)).toEqual([links[0], null, null, null, null]);
    expect(out.recentPRs).toBeNull();
  });
});

it('savedPersonName translates only the saved number', () => {
  const t = (key, { n }) => `Pessoa ${n}`;
  expect(['person:2', 'ana', ''].map((v) => savedPersonName(v, t))).toEqual(['Pessoa 2', 'ana', '']);
});
