import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createGitlabService } from './gitlabService.js';
import { checkGitlabToken } from './gitlabTokenCheck.js';
import { GITLAB_TREE_MAX_PAGES, GITLAB_COMMIT_MAX_PAGES, GITLAB_PAGE_PARALLEL } from '../constants.js';

// fetch is stubbed: each test lists the responses by URL fragment.
const store = {};
let routes;
let calls;

function reply(body, { status = 200, headers = {} } = {}) {
  return { ok: status >= 200 && status < 300, status, headers: new Headers(headers), json: async () => body };
}

beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  vi.stubGlobal('localStorage', { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } });
  calls = [];
  routes = [];
  vi.stubGlobal('fetch', vi.fn(async (url, init = {}) => {
    calls.push({ url: String(url), headers: init.headers ?? {}, body: init.body });
    const route = routes.find(([match]) => (typeof match === 'function' ? match(String(url), init) : String(url).includes(match)));
    if (!route) throw new Error(`unexpected request ${url}`);
    return typeof route[1] === 'function' ? route[1](String(url), init) : route[1];
  }));
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const page = (n, prefix = 'f') => Array.from({ length: n }, (_, i) => ({ path: `${prefix}${i}`, type: 'blob', name: `${prefix}${i}` }));

describe('createGitlabService: requests', () => {
  it('a namespace with subgroups becomes one encoded project id; the token only goes to its own host', async () => {
    store['gitlab_token:gitlab.cin.ufpe.br'] = 'cin-token';
    routes = [
      ['/api/graphql', reply({ data: { project: { archived: false, issuesEnabled: true, mergeRequestsEnabled: true, visibility: 'public' } } })],
      ['/projects/', reply({ path_with_namespace: 'g/sub/p', visibility: 'public', default_branch: 'main', created_at: '2020-01-01T00:00:00Z' })],
    ];
    const cin = createGitlabService('gitlab.cin.ufpe.br');
    const data = await cin.fetchRepository('g/sub', 'p');
    expect(data).toMatchObject({ full_name: 'g/sub/p', private: false });
    const rest = calls.find((c) => c.url.includes('/projects/'));
    expect(rest.url).toBe('https://gitlab.cin.ufpe.br/api/v4/projects/g%2Fsub%2Fp?license=true');
    expect(rest.headers).toEqual({ 'PRIVATE-TOKEN': 'cin-token' });
    expect(JSON.parse(calls.find((c) => c.url.endsWith('/api/graphql')).body).variables).toEqual({ p: 'g/sub/p' });

    calls.length = 0;
    await createGitlabService('gitlab.com').fetchRepository('g', 'p');
    expect(calls.every((c) => c.url.startsWith('https://gitlab.com/') && !('PRIVATE-TOKEN' in c.headers))).toBe(true);
  });

  it('project flags failing (GraphQL) leaves the features enabled, not an error', async () => {
    routes = [
      ['/api/graphql', reply({}, { status: 500 })],
      ['/projects/', reply({ path_with_namespace: 'g/p', visibility: 'internal' })],
    ];
    const data = await createGitlabService('gitlab.com').fetchRepository('g', 'p');
    expect(data).toMatchObject({ private: true, has_issues: true, has_pull_requests: true });
  });

  it('a failed project request throws (never an empty project)', async () => {
    routes = [['/api/graphql', reply({ data: { project: null } })], ['/projects/', reply({ message: '404' }, { status: 404 })]];
    await expect(createGitlabService('gitlab.com').fetchRepository('g', 'p')).rejects.toThrow(/404/);
  });

  it('counts come from X-Total; without it (over 10k) the count throws, never a guess', async () => {
    routes = [
      ['state=all', reply([], { headers: { 'x-total': '7539' } })],
      ['state=merged', reply([{}])],
    ];
    const gl = createGitlabService('gitlab.com');
    await expect(gl.fetchPullRequests('g', 'p')).resolves.toBe(7539);
    await expect(gl.fetchMergedPRsCount('g', 'p')).rejects.toThrow(/total not reported/);
  });

  it('issue counts: one issues_statistics request for open and closed', async () => {
    routes = [['issues_statistics', reply({ statistics: { counts: { all: 5, opened: 2, closed: 3 } } })]];
    const gl = createGitlabService('gitlab.com');
    expect(await Promise.all([gl.fetchOpenIssuesCount('g', 'p'), gl.fetchClosedIssuesCount('g', 'p')])).toEqual([2, 3]);
    expect(calls).toHaveLength(1);
  });

  it('the year of commits is read once for the four charts that need it', async () => {
    routes = [['/repository/commits?since=', reply([{ id: 'a', author_name: 'Ana', author_email: 'a@x', authored_date: new Date().toISOString(), parent_ids: ['p'], stats: { additions: 1, deletions: 0 } }])]];
    const gl = createGitlabService('gitlab.com');
    const [activity, punch, freq, people] = await Promise.all([
      gl.fetchCommitActivity('g', 'p'), gl.fetchPunchCard('g', 'p'), gl.fetchCodeFrequency('g', 'p'), gl.fetchContributorStats('g', 'p'),
    ]);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain('with_stats=true');
    expect(activity.all.at(-1)).toBe(1);
    expect(punch).toHaveLength(1);
    expect(freq.at(-1)[1]).toBe(1);
    expect(people[0].author.login).toBe('Ana');
  });

  it('past the commit page cap the year is incomplete: the charts are TOO_LARGE, never older weeks read as zero', async () => {
    routes = [['/repository/commits?since=', () => reply(page(100).map((_, i) => ({ id: String(i), author_name: 'A', authored_date: new Date().toISOString(), parent_ids: ['p'] })))]];
    const gl = createGitlabService('gitlab.com');
    for (const name of ['fetchCommitActivity', 'fetchPunchCard', 'fetchCodeFrequency', 'fetchContributorStats']) {
      await expect(gl[name]('g', 'p')).rejects.toMatchObject({ code: 'TOO_LARGE' });
    }
  });

  it('the all-time contributor fallback flags bots by name/e-mail', async () => {
    routes = [['/repository/contributors', reply([{ name: 'GitLab Renovate Bot', email: 'x@y', commits: 9 }, { name: 'Ana', email: 'a@x', commits: 3 }])]];
    const list = await createGitlabService('gitlab.com').fetchContributors('g', 'p');
    expect(list.map((c) => [c.login, c.type])).toEqual([['GitLab Renovate Bot', 'Bot'], ['Ana', 'User']]);
  });

  it('saving a token after an anonymous analysis does not reuse the anonymous answers', async () => {
    routes = [['issues_statistics', reply({ statistics: { counts: { opened: 1, closed: 1 } } })]];
    const gl = createGitlabService('gitlab.com');
    await gl.fetchOpenIssuesCount('g', 'p');
    store['gitlab_token:gitlab.com'] = 't';
    await gl.fetchOpenIssuesCount('g', 'p');
    expect(calls).toHaveLength(2);
    expect(calls[1].headers).toEqual({ 'PRIVATE-TOKEN': 't' });
  });

  it(`the tree stops at ${GITLAB_TREE_MAX_PAGES} pages and says it is truncated`, async () => {
    routes = [['/repository/tree?recursive=true', () => reply(page(100))]];
    const tree = await createGitlabService('gitlab.com').fetchRepositoryTree('g', 'p', 'main');
    expect(calls).toHaveLength(GITLAB_TREE_MAX_PAGES);
    expect(tree).toMatchObject({ truncated: true });
    expect(tree.tree).toHaveLength(GITLAB_TREE_MAX_PAGES * 100);
  });

  it('a small tree is complete', async () => {
    routes = [['/repository/tree?recursive=true', reply(page(3))]];
    expect(await createGitlabService('gitlab.com').fetchRepositoryTree('g', 'p', 'main')).toMatchObject({ truncated: false });
  });

  it('health files from targeted listings; an absent .gitlab/ directory (404) is "no template", not a failure', async () => {
    routes = [
      ['issue_templates', reply({ message: '404 Tree Not Found' }, { status: 404 })],
      ['merge_request_templates', reply([{ type: 'blob', name: 'Default.md', path: '.gitlab/merge_request_templates/Default.md' }])],
      ['/repository/tree?per_page=100', reply([{ type: 'blob', name: 'README.md', path: 'README.md' }])],
      ['/projects/g%2Fp?license=true', reply({ license: { key: 'mit' } })],
    ];
    const gl = createGitlabService('gitlab.com');
    const { files } = await gl.fetchCommunityProfile('g', 'p');
    expect(files).toMatchObject({ readme: { path: 'README.md' }, license: { key: 'mit' }, issue_template: null, pull_request_template: { path: '.gitlab/merge_request_templates/Default.md' } });
    expect(await gl.hasIssueTemplateDirectory('g', 'p')).toBe(false);
  });

  it('a listing failing for another reason throws (unknown, not absent)', async () => {
    routes = [['/repository/tree', reply({}, { status: 500 })], ['/projects/', reply({})]];
    await expect(createGitlabService('gitlab.com').fetchCommunityProfile('g', 'p')).rejects.toThrow(/500/);
  });

  it('review stats: a failed size query only marks PR size as failed', async () => {
    routes = [[
      '/api/graphql',
      (url, init) => (JSON.parse(init.body).query.includes('diffStatsSummary')
        ? reply({}, { status: 502 })
        : reply({ data: { project: { mergeRequests: { nodes: [{ iid: 1, createdAt: '2026-11-01T00:00:00Z', mergedAt: '2026-11-02T00:00:00Z', author: { username: 'ana' }, approvedBy: { nodes: [{ username: 'bia' }] }, notes: { nodes: [] } }] } } } })),
    ]];
    const [pr] = await createGitlabService('gitlab.com').fetchPullRequestReviewStats('g', 'p');
    expect(pr).toMatchObject({ approvedByOther: true, sizeFailed: true, changedLines: null });
  });

  it('pipelines of the default branch as Actions runs', async () => {
    routes = [['/pipelines?ref=main&scope=finished', reply([{ source: 'push', status: 'success' }], { headers: { 'x-total': '1' } })]];
    expect(await createGitlabService('gitlab.com').fetchActionRuns('g', 'p', 'main')).toMatchObject({ total_count: 1, workflow_runs: [{ event: 'push', conclusion: 'success' }] });
  });

  it('AI context: root + existing AI directories + .gitignore, read as GitHub\'s; template origin unverified', async () => {
    const { parseAiRepoContext } = await import('../utils/aiProcess.js');
    const tree = (...names) => names.map(([name, type]) => ({ name, type, path: name }));
    routes = [
      ['/repository/tree?per_page=100&path=.agent', reply(tree(['rules', 'tree'], ['skills', 'tree']))],
      ['/repository/tree?per_page=100&path=.pi', reply(tree(['prompts', 'tree']))],
      ['/repository/tree?per_page=100&path=.gitlab%2Fduo', reply({ message: '404 Tree Not Found' }, { status: 404 })],
      ['/repository/tree?per_page=100', reply(tree(['.agent', 'tree'], ['.pi', 'tree'], ['.gitlab', 'tree'], ['.gitignore', 'blob'], ['README.md', 'blob'], ['.gitlab-ci.yml', 'blob']))],
      ['/repository/files/.gitignore/raw?ref=HEAD', { ok: true, status: 200, headers: new Headers(), text: async () => 'node_modules\n.claude/\n' }],
    ];
    const raw = await createGitlabService('gitlab.com').fetchAiRepoContext('g', 'p');
    const ctx = parseAiRepoContext(raw, { allowPrivateTemplate: true });
    expect(ctx.contextPaths).toEqual(expect.arrayContaining(['.agent/rules', '.agent/skills', '.pi/prompts', '.gitignore']));
    expect(ctx.gitignore).toContain('.claude/');
    expect(ctx.claudeSettings).toBeNull(); // no .claude directory: nothing to read, not unverified
    expect(ctx.templatePaths).toBeNull(); // GitLab reports no template: origin not verified
    expect(ctx.unverified).toEqual([]);
    expect(ctx.rootPaths).toContain('.gitlab-ci.yml');
    // Only directories present at the root were listed: no request for .github, .claude…
    expect(calls.some((c) => /path=\.github/.test(c.url))).toBe(false);
  });

  it('AI context: a full root page may be truncated, so a .gitignore not seen there is "not verified", not absent', async () => {
    const { parseAiRepoContext } = await import('../utils/aiProcess.js');
    routes = [['/repository/tree?per_page=100', reply(page(100, 'dir').map((e) => ({ ...e, type: 'tree' })))]];
    const ctx = parseAiRepoContext(await createGitlabService('gitlab.com').fetchAiRepoContext('g', 'p'));
    expect(ctx.unverified).toEqual(expect.arrayContaining(['gitignore', 'claudeSettings', 'listings']));
  });

  it('AI context without listings (Dashboard): only the files are read', async () => {
    routes = [
      ['/repository/files/.gitignore/raw?ref=HEAD', { ok: true, status: 200, headers: new Headers(), text: async () => '.cursor/' }],
      ['/repository/tree?per_page=100', reply([{ name: '.agent', type: 'tree' }, { name: '.gitignore', type: 'blob' }])],
    ];
    const raw = await createGitlabService('gitlab.com').fetchAiRepoContext('g', 'p', { listings: false });
    expect(calls.map((c) => c.url).filter((u) => /path=/.test(u))).toEqual([]);
    expect(raw.repository.gitignore.text).toBe('.cursor/');
    expect(raw.templateUnsupported).toBe(true);
  });

  it('AI context: a listing that fails is "not verified" (partial error), not "absent"', async () => {
    const { parseAiRepoContext } = await import('../utils/aiProcess.js');
    routes = [
      ['/repository/tree?per_page=100&path=.agent', reply({}, { status: 500 })],
      ['/repository/tree?per_page=100', reply([{ name: '.agent', type: 'tree', path: '.agent' }])],
    ];
    const ctx = parseAiRepoContext(await createGitlabService('gitlab.com').fetchAiRepoContext('g', 'p'));
    expect(ctx.unverified).toContain('listings');
  });
});

describe('createGitlabService: pages in parallel', () => {
  const pageNumber = (url) => Number(new URL(url).searchParams.get('page'));
  const treePage = (n, size = 100) => page(size, `p${n}-`);

  it('X-Total-Pages known: pages 2+ requested together, only those that exist, kept in page order', async () => {
    const pending = [];
    routes = [['/repository/tree?recursive=true', (url) => {
      const n = pageNumber(url);
      if (n === 1) return reply(treePage(1), { headers: { 'x-total-pages': '4', 'x-total': '400' } });
      return new Promise((resolve) => pending.push([n, () => resolve(reply(treePage(n)))]));
    }]];
    const result = createGitlabService('gitlab.com').fetchRepositoryTree('g', 'p', 'main');
    await vi.waitFor(() => expect(pending).toHaveLength(Math.min(GITLAB_PAGE_PARALLEL, 3)));
    // answers arrive out of order: the list still follows the pages
    for (const [, resolve] of [...pending].reverse()) resolve();
    await vi.waitFor(() => expect(pending).toHaveLength(3));
    for (const [, resolve] of pending.slice(GITLAB_PAGE_PARALLEL)) resolve();
    const tree = await result;
    expect(calls.map((c) => pageNumber(c.url))).toEqual([1, 2, 3, 4]);
    expect(tree.truncated).toBe(false);
    expect(tree.tree.map((e) => e.path.split('-')[0])).toEqual([...Array(4)].flatMap((_, i) => Array(100).fill(`p${i + 1}`)));
  });

  it('X-Total-Pages past the cap: reads up to the cap and says it is truncated', async () => {
    routes = [['/repository/tree?recursive=true', (url) => reply(treePage(pageNumber(url)), { headers: { 'x-total-pages': '44' } })]];
    const tree = await createGitlabService('gitlab.com').fetchRepositoryTree('g', 'p', 'main');
    expect(calls).toHaveLength(GITLAB_TREE_MAX_PAGES);
    expect(tree.truncated).toBe(true);
  });

  it('X-Total-Pages equal to the pages read: complete, not capped, no extra request', async () => {
    routes = [['/repository/tree?recursive=true', (url) => reply(treePage(pageNumber(url)), { headers: { 'x-total-pages': String(GITLAB_TREE_MAX_PAGES) } })]];
    const tree = await createGitlabService('gitlab.com').fetchRepositoryTree('g', 'p', 'main');
    expect(calls).toHaveLength(GITLAB_TREE_MAX_PAGES);
    expect(tree.truncated).toBe(false);
  });

  it('without X-Total-Pages (commits): batches stop at the first short page; the year is complete', async () => {
    const commit = (n, i) => ({ id: `${n}-${i}`, author_name: 'Ana', authored_date: new Date().toISOString(), parent_ids: ['p'] });
    routes = [['/repository/commits?since=', (url) => {
      const n = pageNumber(url);
      const size = n <= 2 ? 100 : n === 3 ? 40 : 0;
      return reply(Array.from({ length: size }, (_, i) => commit(n, i)));
    }]];
    const activity = await createGitlabService('gitlab.com').fetchCommitActivity('g', 'p');
    expect(activity.all.at(-1)).toBe(240);
    const pages = calls.map((c) => pageNumber(c.url));
    expect(pages).toEqual([1, ...Array.from({ length: GITLAB_PAGE_PARALLEL }, (_, i) => i + 2)]);
    expect(Math.max(...pages)).toBeLessThanOrEqual(GITLAB_COMMIT_MAX_PAGES);
  });

  it('a page failing fails the listing (never a shorter list read as complete)', async () => {
    routes = [['/repository/tree?recursive=true', (url) => (pageNumber(url) === 3 ? reply({}, { status: 500 }) : reply(treePage(pageNumber(url)), { headers: { 'x-total-pages': '5' } }))]];
    await expect(createGitlabService('gitlab.com').fetchRepositoryTree('g', 'p', 'main')).rejects.toThrow(/500/);
  });
});

describe('createGitlabService: refused token', () => {
  it('401 with this host\'s token → TOKEN_REJECTED with the host (REST and GraphQL); without a token, a plain 401', async () => {
    store['gitlab_token:gitlab.cin.ufpe.br'] = 'expired';
    routes = [['/api/graphql', reply({}, { status: 401 })], ['/projects/', reply({ message: '401 Unauthorized' }, { status: 401 })]];
    const cin = createGitlabService('gitlab.cin.ufpe.br');
    await expect(cin.fetchRepository('g', 'p')).rejects.toMatchObject({ code: 'TOKEN_REJECTED', host: 'gitlab.cin.ufpe.br' });
    await expect(cin.fetchPullRequestReviewStats('g', 'p')).rejects.toMatchObject({ code: 'TOKEN_REJECTED' });
    const anon = await createGitlabService('gitlab.com').fetchRepository('g', 'p').catch((e) => e);
    expect(anon.code).toBeUndefined();
    expect(anon.status).toBe(401);
  });

  it('429 → RATE_LIMITED for that host, not a generic failure', async () => {
    routes = [['/api/graphql', reply({}, { status: 429 })], ['/projects/', reply({ message: 'Retry later' }, { status: 429 })]];
    await expect(createGitlabService('gitlab.cin.ufpe.br').fetchRepository('g', 'p')).rejects.toMatchObject({ code: 'RATE_LIMITED', host: 'gitlab.cin.ufpe.br' });
  });

  it('404 → NOT_FOUND, message keeps the status (Classroom reads it)', async () => {
    routes = [['/api/graphql', reply({ data: { project: null } })], ['/projects/', reply({ message: '404 Project Not Found' }, { status: 404 })]];
    await expect(createGitlabService('gitlab.com').fetchRepository('g', 'p')).rejects.toMatchObject({ code: 'NOT_FOUND', message: expect.stringMatching(/404/) });
  });
});

describe('createGitlabService: Classroom', () => {
  it('commit history of the period: since/until sent, history nodes, capped at the page limit', async () => {
    routes = [['/repository/commits?since=', () => reply(page(100).map((_, i) => ({ id: String(i), author_name: 'Ana', message: 'feat: x', parent_ids: ['p'] })))]];
    const h = await createGitlabService('gitlab.com').fetchCommitHistoryInPeriod('g/sub', 'p', '2026-08-01T00:00:00.000Z', '2026-11-30T23:59:59.000Z', 2);
    expect(calls[0].url).toContain('/projects/g%2Fsub%2Fp/repository/commits?since=2026-08-01T00%3A00%3A00.000Z&until=2026-11-30T23%3A59%3A59.000Z');
    expect(h).toMatchObject({ totalCount: 200, capped: true });
    expect(h.nodes[0]).toMatchObject({ message: 'feat: x', author: { user: { login: 'Ana' } } });
  });

  it('merged MRs of the period: merge-date filter as variables, pages until the end', async () => {
    const mr = (iid) => ({ iid, createdAt: '2026-09-01T00:00:00Z', mergedAt: '2026-09-02T00:00:00Z', author: { username: 'ana' }, approvedBy: { nodes: [] }, notes: { nodes: [] } });
    let n = 0;
    routes = [['/api/graphql', () => reply({ data: { project: { mergeRequests: n++ === 0
      ? { pageInfo: { hasNextPage: true, endCursor: 'c1' }, nodes: [mr(1)] }
      : { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [mr(2)] } } } })]];
    const res = await createGitlabService('gitlab.com').fetchMergedPullRequestsInPeriod('g', 'p', '2026-08-01T00:00:00Z', '2026-11-30T23:59:59Z');
    expect(res).toMatchObject({ capped: false });
    expect(res.stats).toHaveLength(2);
    const vars = calls.map((c) => JSON.parse(c.body).variables);
    expect(vars).toEqual([{ p: 'g/p', a: '2026-08-01T00:00:00Z', b: '2026-11-30T23:59:59Z', after: null }, { p: 'g/p', a: '2026-08-01T00:00:00Z', b: '2026-11-30T23:59:59Z', after: 'c1' }]);
  });

  it('CI of the period: pushes to the default branch and MR pipelines, as Actions runs', async () => {
    routes = [['/pipelines?scope=finished&created_after=', reply([
      { source: 'push', ref: 'main', status: 'success' }, { source: 'push', ref: 'dev', status: 'failed' },
      { source: 'merge_request_event', ref: 'refs/merge-requests/1/head', status: 'failed' },
    ])], ['/merge_requests?', reply([{ iid: 1, project_id: 7, source_project_id: 7, target_branch: 'main', author: { username: 'ana' } }])]];
    const runs = await createGitlabService('gitlab.com').fetchCiRunsInPeriod('g', 'p', 'main', '2026-08-01', '2026-11-30');
    expect(calls[0].url).toContain('created_after=2026-08-01T00%3A00%3A00Z&created_before=2026-11-30T23%3A59%3A59Z');
    expect(runs).toMatchObject({ total_count: 2, capped: false });
    expect(runs.workflow_runs.map((r) => [r.event, r.conclusion])).toEqual([['push', 'success'], ['pull_request', 'failure']]);
  });

  it('CI of the period: MR pipelines from forks, Dependabot/Renovate or to another branch are left out; agents count', async () => {
    const mrPipeline = (iid, suffix = 'head') => ({ source: 'merge_request_event', ref: `refs/merge-requests/${iid}/${suffix}`, status: 'success' });
    routes = [
      ['/pipelines?scope=finished', reply([mrPipeline(1), mrPipeline(1, 'merge'), mrPipeline(2), mrPipeline(3), mrPipeline(4), mrPipeline(5), mrPipeline(6), mrPipeline(9)])],
      ['/merge_requests?', reply([
        { iid: 1, project_id: 7, source_project_id: 7, target_branch: 'main', author: { username: 'ana' } },
        { iid: 2, project_id: 7, source_project_id: 99, target_branch: 'main', author: { username: 'outsider' } },
        { iid: 3, project_id: 7, source_project_id: 7, target_branch: 'main', author: { username: 'renovate-bot', name: 'Renovate Bot' } },
        { iid: 4, project_id: 7, source_project_id: 7, target_branch: 'main', author: { username: 'project_7_bot_ab12', name: 'Dependabot' } },
        { iid: 5, project_id: 7, source_project_id: 7, target_branch: 'dev', author: { username: 'ana' } },
        { iid: 6, project_id: 7, source_project_id: 7, target_branch: 'main', author: { username: 'GitLabDuo', name: 'GitLab Duo' } },
      ])],
    ];
    const runs = await createGitlabService('gitlab.com').fetchCiRunsInPeriod('g', 'p', 'main', '2026-08-01', '2026-11-30');
    const lookup = calls.filter((c) => c.url.includes('/merge_requests?'));
    expect(lookup).toHaveLength(1);
    expect(decodeURIComponent(lookup[0].url)).toContain('state=all&per_page=100&iids[]=1&iids[]=2&iids[]=3&iids[]=4&iids[]=5&iids[]=6&iids[]=9');
    // kept: MR 1 (twice: head and merge refs), the agent's MR 6, and MR 9 (not returned: unknown, kept)
    expect(runs.total_count).toBe(4);
  });

  it('CI of the period: no MR pipelines, no MR request', async () => {
    routes = [['/pipelines?scope=finished', reply([{ source: 'push', ref: 'main', status: 'success' }])]];
    expect((await createGitlabService('gitlab.com').fetchCiRunsInPeriod('g', 'p', 'main', '2026-08-01', '2026-11-30')).total_count).toBe(1);
    expect(calls).toHaveLength(1);
  });

  it('CI of the period: the MR lookup failing fails the CI (never MR pipelines counted unfiltered)', async () => {
    routes = [
      ['/pipelines?scope=finished', reply([{ source: 'merge_request_event', ref: 'refs/merge-requests/1/head', status: 'success' }])],
      ['/merge_requests?', reply({ message: '404' }, { status: 404 })],
    ];
    await expect(createGitlabService('gitlab.com').fetchCiRunsInPeriod('g', 'p', 'main', '2026-08-01', '2026-11-30')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('CI/CD turned off (403/404) is "no pipelines", not a failure', async () => {
    routes = [['/pipelines?', reply({ message: '403 Forbidden' }, { status: 403 })]];
    expect(await createGitlabService('gitlab.com').fetchCiRunsInPeriod('g', 'p', 'main', '2026-08-01', '2026-11-30')).toEqual({ total_count: 0, workflow_runs: [], capped: false });
  });

  it('commits of the period: the count is a minimum when the page cap is reached', async () => {
    routes = [['/repository/commits?since=', () => reply(page(100).map((_, i) => ({ id: String(i), author_name: 'A', parent_ids: ['p'] })))]];
    expect(await createGitlabService('gitlab.com').fetchCommitHistoryInPeriod('g', 'p', 'a', 'b', 1)).toMatchObject({ totalCount: 100, totalIsMinimum: true });
  });

  it('config authorship: one request per path (encoded), author name as login, complete when under the page', async () => {
    routes = [
      ['path=.agent%2Fskills', reply([{ author_name: 'Ana', author_email: 'a@x', committed_date: '2026-09-01T00:00:00Z', parent_ids: ['p'] }])],
      ['path=.pi', reply({ message: '404' }, { status: 404 })],
    ];
    const res = await createGitlabService('gitlab.com').fetchAiConfigAuthorship('g/sub', 'p', ['.agent/skills', '.pi']);
    expect(calls.some((c) => c.url.includes('/projects/g%2Fsub%2Fp/repository/commits?path=.agent%2Fskills&per_page='))).toBe(true);
    expect(res).toEqual([
      { path: '.agent/skills', commits: [{ login: 'Ana', name: 'Ana', email: 'a@x', date: '2026-09-01T00:00:00Z' }], complete: true },
      { path: '.pi', commits: [], complete: false }, // 404 / failed: unknown, not "nobody"
    ]);
  });

  it('config authorship: every path failing throws (column n/d), keeping TOKEN_REJECTED as the cause', async () => {
    store['gitlab_token:gitlab.com'] = 'expired';
    routes = [['/repository/commits?path=', reply({}, { status: 401 })]];
    await expect(createGitlabService('gitlab.com').fetchAiConfigAuthorship('g', 'p', ['CLAUDE.md', '.pi'])).rejects.toMatchObject({ code: 'TOKEN_REJECTED' });
  });

  it('group import: subgroups included, shared projects out, same shape as the GitHub import', async () => {
    routes = [['/groups/', reply([{ path_with_namespace: 'disc/2026/t1', path: 't1', visibility: 'internal', archived: false }])]];
    const res = await createGitlabService('gitlab.cin.ufpe.br').fetchGroupProjects('disc/2026');
    expect(calls[0].url).toContain('/groups/disc%2F2026/projects?include_subgroups=true&with_shared=false');
    expect(res).toEqual({ repos: [{ fullName: 'gitlab.cin.ufpe.br/disc/2026/t1', archived: false }], capped: false });
  });
});

describe('checkGitlabToken', () => {
  it.each([
    [reply({ scopes: ['read_api'], active: true, expires_at: '2026-12-01' }), { ok: true, expiresAt: '2026-12-01' }],
    [reply({ scopes: ['read_user'], active: true }), { ok: false, reason: 'scope' }],
    [reply({ scopes: ['read_api'], active: false }), { ok: false, reason: 'inactive' }],
    [reply({}, { status: 401 }), { ok: false, reason: 'invalid' }],
    [reply({ error: 'insufficient_scope' }, { status: 403 }), { ok: false, reason: 'scope' }],
  ])('%#', async (response, expected) => {
    routes = [['/personal_access_tokens/self', response]];
    expect(await checkGitlabToken('gitlab.cin.ufpe.br', 't')).toMatchObject(expected);
    expect(calls[0]).toMatchObject({ url: 'https://gitlab.cin.ufpe.br/api/v4/personal_access_tokens/self', headers: { 'PRIVATE-TOKEN': 't' } });
  });
});
