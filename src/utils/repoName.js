// GitHub owner/repo segments: alphanumeric, dots, hyphens, underscores only —
// no slashes, backslashes or control characters. Defense in depth for app-built
// routes (/timeline/…, ?alias=): names can originate from a Supabase
// snapshot (analytics_searches), which was reachable by open INSERT for anon
// users in the past, or from the URL, so they aren't trusted just because
// react-router is patched.
export const SAFE_GITHUB_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

// A repository name (not an owner) may also start with '.', '_' or '-'
// (org/.github), but is never '.' or '..'. Used by parseRepoRef and withPath (repoRef.js).
const GITHUB_REPO_SEGMENT_PATTERN = /^[A-Za-z0-9._-]+$/;
export const isSafeGithubRepoName = (s) => GITHUB_REPO_SEGMENT_PATTERN.test(s) && s !== '.' && s !== '..';
