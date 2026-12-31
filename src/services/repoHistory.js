// Saved history (Timeline, Benchmark) of a repository on any platform.
import analytics from './analytics.js';
import { getProvider } from './providers/index.js';
import { rateLimitI18n, rateLimitInfo } from '../utils/rateLimit.js';
import { withExponentialBackoff } from '../utils/retry.js';
import { hasToken } from './tokens.js';
import { INPUT_ERROR_KEYS, notFoundKey } from '../utils/repoErrors.js';
import { ownerAndRepo, parseRepoRef, repoListName, withPath } from '../utils/repoRef.js';

const REPO_LOOKUP_TIMEOUT_MS = 5000;

/**
 * Timeline rows. Renamed repos: rows before the rename are under the old name (facebook/react),
 * newer ones under the canonical one (react/react). The ref and the alias are read right away; in
 * parallel the platform resolves the ref to its canonical name — bounded, public repos only, and
 * its failure just skips that step. Throws when the history itself couldn't be read.
 */
export async function fetchTimelineRows(ref, alias = null, { timeoutMs = REPO_LOOKUP_TIMEOUT_MS } = {}) {
  const known = [ref.path, alias];
  const canonicalLookup = Promise.race([
    getProvider(ref).fetchRepository(...ownerAndRepo(ref)).then((r) => (r?.private === false ? withPath(ref, r.full_name)?.path ?? null : null)),
    new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs)),
  ]).catch(() => null);
  const [rows, canonical] = await Promise.all([analytics.getMergedHistory(known, ref), canonicalLookup]);
  if (!canonical || known.some((n) => n?.toLowerCase() === canonical.toLowerCase())) return rows;
  return rows.concat(await analytics.getMergedHistory([canonical], ref).catch(() => []));
}

/**
 * What was typed in the Benchmark → { repo } or { error: { key, options, provider } }.
 *
 * Privacy gate: the Benchmark reads history straight from Supabase and never goes through
 * useRepository, so it checks the visibility live before a repository can be selected. Transient
 * failures are retried with backoff (short baseDelay: ~3 s at worst); a refused token, a missing
 * repository or a usage limit isn't. Fail closed: anything but a confirmed public repository is refused.
 */
export async function resolveBenchmarkRepo(input, { baseDelay = 300 } = {}) {
  const { ref: typed, error: problem } = parseRepoRef(input);
  if (problem) return { error: { key: INPUT_ERROR_KEYS[problem] } };
  const refuse = (key, options = { host: typed.host }) => ({ error: { key, options, provider: typed.provider } });
  const service = getProvider(typed);
  if (!service) return refuse('errors.providerUnavailable');

  let info;
  try {
    info = await withExponentialBackoff(() => service.fetchRepository(...ownerAndRepo(typed)), 3, baseDelay);
  } catch (error) {
    if (error?.code === 'RATE_LIMITED') {
      const { key, options } = rateLimitI18n(rateLimitInfo(error, { noToken: typed.provider === 'github' && !hasToken(typed) }));
      return refuse(key, options);
    }
    if (error?.code === 'TOKEN_REJECTED') return refuse('errors.tokenRejected');
    if (error?.code === 'NOT_FOUND') return refuse(notFoundKey(typed));
    return refuse('errors.privacyCheckFailed');
  }
  if (info?.private === true) return refuse('errors.privateRepo');
  if (info?.private !== false) return refuse('errors.visibilityUnknown');

  // Snapshots are saved under the canonical name (facebook/react → react/react); rows saved
  // before the rename are under the typed one.
  const ref = withPath(typed, info.full_name);
  if (!ref) return refuse('errors.repoInputInvalid');
  return {
    repo: {
      ref,
      fullName: repoListName(ref), // GitLab with its host: says the platform and never collides with GitHub's
      aliases: ref.path.toLowerCase() === typed.path.toLowerCase() ? [] : [typed.path],
    },
  };
}
