// Apart from gitlabService.js on purpose: the settings modal is in the entry chunk
// (RouteErrorBoundary), and importing the service there would make every page download it
// (src/entryGraph.test.js).
const TOKEN_CHECK_TIMEOUT_MS = 10_000;

/**
 * Checks a token on its own host: GET /personal_access_tokens/self.
 * → { ok, scopes, expiresAt, active } or throws (network, 401 → invalid).
 * Only legacy tokens with read_api are supported (docs/ESTUDO_GITLAB.md, 2.1).
 */
export async function checkGitlabToken(host, token) {
  const response = await fetch(`https://${host}/api/v4/personal_access_tokens/self`, {
    headers: { 'PRIVATE-TOKEN': token },
    signal: AbortSignal.timeout(TOKEN_CHECK_TIMEOUT_MS),
  });
  if (response.status === 401) return { ok: false, reason: 'invalid' };
  // insufficient_scope: a token without read_api/api
  if (response.status === 403) return { ok: false, reason: 'scope' };
  if (!response.ok) throw new Error(`GitLab token check failed: HTTP ${response.status}`);
  const data = await response.json();
  const scopes = Array.isArray(data.scopes) ? data.scopes : [];
  if (data.revoked || data.active === false) return { ok: false, reason: 'inactive', expiresAt: data.expires_at ?? null };
  if (!scopes.includes('read_api') && !scopes.includes('api')) return { ok: false, reason: 'scope', scopes };
  return { ok: true, scopes, expiresAt: data.expires_at ?? null };
}
