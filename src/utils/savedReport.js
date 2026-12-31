/**
 * What goes to the public database, as opposed to what the page shows: anyone can
 * open a saved report (permalink, RPC), so it carries no e-mail address and only the
 * fields a snapshot renders of each commit and pull request.
 *
 * GitLab commits have no account, only the author's name, usually a real one: people
 * are saved as "person:1", "person:2"… (the contributors' order) and shown as
 * "Person 1" by nameSavedPeople. The live analysis and Classroom keep the names.
 * Titles, branch names and descriptions are saved as written, minus e-mails.
 */
const EMAIL = /[\w.+-]+@(?:[\w-]+\.)+[a-z]{2,}/gi;
const PERSON = /^person:(\d+)$/;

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
    message: String(c.commit?.message ?? '').split('\n')[0],
    author: { name: c.commit?.author?.name ?? null, date: c.commit?.author?.date ?? null },
  },
  author: c.author ? { login: c.author.login, avatar_url: c.author.avatar_url } : null,
});

const savedPullRequest = ({ number, title, html_url, state, created_at, merged_at }) => ({ number, title, html_url, state, created_at, merged_at });

function withoutNames(report) {
  const ids = new Map();
  const id = (name) => {
    if (!name) return name;
    if (!ids.has(name)) ids.set(name, `person:${ids.size + 1}`);
    return ids.get(name);
  };
  const people = (list) => list?.map((p) => ({ ...p, login: id(p.login) }));
  // Contributors first: they set the numbering
  const contributors = people(report.contributors);
  return {
    ...report,
    contributors: contributors ?? report.contributors,
    ...(report.busFactor?.topContributor && { busFactor: { ...report.busFactor, topContributor: id(report.busFactor.topContributor) } }),
    ...(report.busFactorAnalysis?.keyDevelopers && { busFactorAnalysis: { ...report.busFactorAnalysis, keyDevelopers: people(report.busFactorAnalysis.keyDevelopers) } }),
    recentCommits: report.recentCommits?.map((c) => ({ ...c, commit: { ...c.commit, author: { ...c.commit.author, name: id(c.commit.author.name) } } })) ?? report.recentCommits,
  };
}

/** The report as it is persisted (analytics.saveSearch). Doesn't change the one on screen. */
export function toSavedReport(report) {
  const slim = {
    ...report,
    recentCommits: report.recentCommits?.map(savedCommit) ?? report.recentCommits,
    recentPRs: report.recentPRs?.map(savedPullRequest) ?? report.recentPRs,
  };
  // Names before e-mails: a GitLab author without a name goes by the e-mail
  return mapStrings(report.provider === 'gitlab' ? withoutNames(slim) : slim, (s) => s.replace(EMAIL, '[e-mail]'));
}

/** A saved report with "person:1" as "Person 1", in the page's language. */
export function nameSavedPeople(report, t) {
  if (!report || report.provider !== 'gitlab') return report;
  return mapStrings(report, (s) => { const m = PERSON.exec(s); return m ? t('people.anonymous', { n: m[1] }) : s; });
}
