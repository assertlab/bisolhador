import { isGitlabBot } from './gitlabData.js';

/**
 * What goes to the public database, as opposed to what the page shows: anyone can
 * open a saved report (permalink, RPC), so it carries no e-mail address and only the
 * fields a snapshot renders of each commit and pull request.
 *
 * GitLab commits have no account, only the author's name, usually a real one: people
 * are saved as "person:1", "person:2"… (the contributors' order; bots keep
 * their name) and shown as "Person 1" by nameSavedPeople. The live analysis and Classroom keep the names.
 * Titles, branch names and descriptions are saved as written, minus e-mails.
 */
// Bounded and only run on strings with an "@": commit titles are untrusted and may be huge.
const EMAIL = /[\p{L}\p{M}\p{N}_.+-]{1,64}@(?:[\p{L}\p{M}\p{N}_-]{1,63}\.)+\p{L}{2,}/gu;
const withoutEmails = (s) => (s.includes('@') ? s.replace(EMAIL, '[e-mail]') : s);
const TITLE_MAX = 300;
const PERSON = /^person:(\d+)$/;
const person = (index) => `person:${index + 1}`;

function mapStrings(value, fn) {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map((v) => mapStrings(v, fn));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, mapStrings(v, fn)]));
  return value;
}

// First line only: the rest of the message isn't shown and holds the Co-authored-by trailers.
const savedCommit = (c) => ({
  sha: c.sha,
  html_url: c.html_url,
  commit: {
    message: String(c.commit?.message ?? '').split('\n')[0].slice(0, TITLE_MAX),
    author: { name: c.commit?.author?.name ?? null, date: c.commit?.author?.date ?? null },
  },
  author: c.author ? { login: c.author.login, avatar_url: c.author.avatar_url } : null,
});

const savedPullRequest = ({ number, title, html_url, state, created_at, merged_at }) => ({ number, title: String(title ?? '').slice(0, TITLE_MAX), html_url, state, created_at, merged_at });

/**
 * People numbered by their row in the contributors table. The table groups commits by e-mail
 * (`key`, see contributorStats), so commits are matched by it too: names repeat and vary.
 * keyDevelopers is the start of the same table; topContributor is its first row.
 */
function withoutNames(report) {
  const keys = (report.contributors ?? []).map((p) => p.key);
  const nameOf = ({ name, email } = {}) => {
    if (isGitlabBot({ name, email })) return name;
    const key = (email || name || '').toLowerCase();
    if (!key) return null;
    if (!keys.includes(key)) keys.push(key);
    return person(keys.indexOf(key));
  };
  const numbered = (list) => list?.map((p, i) => ({ ...p, key: undefined, login: person(i) }));
  return {
    ...report,
    contributors: numbered(report.contributors) ?? report.contributors,
    ...(report.busFactor?.topContributor && { busFactor: { ...report.busFactor, topContributor: person(0) } }),
    ...(report.busFactorAnalysis?.keyDevelopers && { busFactorAnalysis: { ...report.busFactorAnalysis, keyDevelopers: numbered(report.busFactorAnalysis.keyDevelopers) } }),
    recentCommits: report.recentCommits?.map((c) => ({ ...c, commit: { ...c.commit, author: { ...c.commit?.author, name: nameOf(c.commit?.author) } } })) ?? report.recentCommits,
  };
}

/** The report as it is persisted (analytics.saveSearch). Doesn't change the one on screen. */
export function toSavedReport(report) {
  // Names first: they need the e-mails the next step drops
  const people = report.provider === 'gitlab' ? withoutNames(report) : report;
  return mapStrings({
    ...people,
    recentCommits: people.recentCommits?.map(savedCommit) ?? people.recentCommits,
    recentPRs: people.recentPRs?.map(savedPullRequest) ?? people.recentPRs,
  }, withoutEmails);
}

/**
 * A saved report's commit and PR links, kept only when they point to the project's own platform:
 * anyone can write a row, and the page would send visitors wherever it says.
 */
export function withCheckedLinks(report, host) {
  const checked = (list) => (Array.isArray(list) ? list.map((x) => ({ ...x, html_url: String(x?.html_url ?? '').startsWith(`https://${host}/`) ? x.html_url : null })) : list);
  return { ...report, recentCommits: checked(report.recentCommits), recentPRs: checked(report.recentPRs) };
}

/** "person:1" → "Person 1", in the page's language; anything else as it is. */
export function savedPersonName(value, t) {
  const m = PERSON.exec(value);
  return m ? t('people.anonymous', { n: m[1] }) : value;
}

/** A saved report with "person:1" as "Person 1", in the page's language. */
export function nameSavedPeople(report, t) {
  if (!report || report.provider !== 'gitlab') return report;
  return mapStrings(report, (s) => savedPersonName(s, t));
}
