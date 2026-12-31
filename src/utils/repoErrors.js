// Texts (errors.*) for a repository that couldn't be used, shared by the Dashboard, Timeline and Benchmark.
import { hasToken } from '../services/tokens.js';

/** parseRepoRef's error → text key. */
export const INPUT_ERROR_KEYS = {
  invalid: 'errors.repoInputInvalid',
  hostRequired: 'errors.repoHostRequired',
  hostNotAllowed: 'errors.repoHostNotAllowed',
};

/** A 404. GitLab: with a token, the project is missing or that token can't see it; without one, it may need login. */
export function notFoundKey(ref) {
  if (ref.provider !== 'gitlab') return 'errors.repoNotFound';
  return hasToken(ref) ? 'errors.repoNotFoundGitlabToken' : 'errors.repoNotFoundGitlab';
}
