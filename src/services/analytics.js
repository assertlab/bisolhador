import ReactGA from "react-ga4";
import { supabase } from "./supabase.js";
import { parseRepoRef } from "../utils/repoRef.js";
import { hasToken } from "./tokens.js";

/**
 * Classroom mode may list private repositories (in the URL, the table links
 * and the form). GA4 enhanced measurement sends those regardless of our
 * config, so GA is switched off — gtag's documented opt-out flag — from the
 * first visit to /turma until the page is closed (navigating away keeps it off:
 * the next hit would still carry /turma?repos=… as referrer).
 */
function disableIfClassroom(path) {
  const id = import.meta.env.VITE_GA_ID;
  if (id && String(path).startsWith('/turma')) window[`ga-disable-${id}`] = true;
  return Boolean(id && window[`ga-disable-${id}`]);
}

/** GA off for the rest of the page session (gtag's opt-out flag), as in Classroom mode. */
function disable() {
  const id = import.meta.env.VITE_GA_ID;
  if (id) window[`ga-disable-${id}`] = true;
}

/**
 * The Dashboard analyzes private repositories (GitHub private, GitLab internal/private) with the
 * user's token. Whether one is private is only known after the first request, but the name is in
 * the URL (?q=) before that, and GA4 enhanced measurement (history page views, site search on `q`)
 * would send it. So a search for a host the user has a token for may be private: GA goes off
 * before the name reaches the URL, for the rest of the page session. Without a token, a private
 * repository can't be read at all (404), so public-only searches keep GA.
 */
export function searchMayBePrivate(name) {
  const { ref } = parseRepoRef(String(name ?? ''));
  return Boolean(ref && hasToken(ref));
}

/** The Timeline has the name in the path (/timeline/<name>): same rule, for an address typed or opened directly. */
function disableIfPrivateTimeline(path) {
  const name = /^\/timeline\/([^?#]+)/.exec(String(path))?.[1];
  if (name && searchMayBePrivate(name)) disable();
}

/** The path GA gets: no query string or hash, and no repository name (/timeline/<name> → /timeline). */
const pathForGa = (path) => String(path).split(/[?#]/)[0].replace(/^\/timeline\/.*/, '/timeline');

/** origin + path (see initialize). */
export const pathOnlyLocation = (path) => `${window.location.origin}${pathForGa(path)}`;

const analytics = {
  // GA4 attaches the current URL (page_location) to every hit. With the
  // default config that included the query string — ?q=owner/repo,
  // ?repos=… — so our own hits send origin + path: no automatic page_view,
  // page_location set per route. That does NOT cover GA4 enhanced
  // measurement (history page views, outbound clicks, form interactions,
  // site search read the real URL/links), hence disableIfClassroom.
  initialize() {
    disableIfClassroom(window.location.pathname);
    disableIfPrivateTimeline(window.location.pathname);
    // A Dashboard link opened directly (/?q=…) that may be private: off before any hit
    if (searchMayBePrivate(new URLSearchParams(window.location.search).get("q"))) disable();
    ReactGA.initialize(import.meta.env.VITE_GA_ID, {
      gtagOptions: { send_page_view: false, page_location: pathOnlyLocation(window.location.pathname) },
    });
  },

  disable,

  /** Before a Dashboard search goes into the URL (see searchMayBePrivate). */
  disableIfPrivateSearch(name) {
    if (searchMayBePrivate(name)) disable();
  },

  trackPageView(path) {
    if (disableIfClassroom(path)) return;
    disableIfPrivateTimeline(path);
    const location = pathOnlyLocation(path);
    ReactGA.gtag("set", { page_location: location });
    ReactGA.send({ hitType: "pageview", page: pathForGa(path), location });
  },

  async saveSearch(data, fullData = null) {
    if (
      !import.meta.env.VITE_SUPABASE_URL ||
      !import.meta.env.VITE_SUPABASE_ANON_KEY
    ) {
      return null;
    }

    try {
      const rpcPayload = {
        p_repo_name: data.name,
        p_provider: data.provider ?? "github",
        p_host: data.host ?? "github.com",
        p_owner_type: data.ownerType,
        p_language: data.language || null,
        p_stars: parseInt(data.stars) || 0,
        p_forks: parseInt(data.forks) || 0,
        p_issues: parseInt(data.issues) || 0,
        p_subscribers: parseInt(data.subscribers) || 0,
        // null = not measured (e.g. forks have no community profile), not 0%.
        p_health_score: Number.isFinite(parseFloat(data.healthScore)) ? parseFloat(data.healthScore) : null,
        p_last_push_at: data.lastPush || null,
        p_full_report:
          fullData &&
          typeof fullData === "object" &&
          Object.keys(fullData).length > 0
            ? (() => {
                try {
                  // A plain object for the jsonb parameter. It used to be
                  // JSON.stringify'd, and supabase-js encodes the body again,
                  // so every full_report was stored as a JSON *string* inside
                  // jsonb (found in the 2026-10 audit; readers use
                  // parseFullReport, which accepts both). The round-trip drops
                  // anything non-serializable.
                  return JSON.parse(JSON.stringify(fullData));
                } catch (e) {
                  console.warn(
                    "[Analytics] Failed to serialize fullData:",
                    e.message,
                  );
                  return null;
                }
              })()
            : null,
      };

      const { data: result, error } = await supabase.rpc(
        "registrar_busca",
        rpcPayload,
      );
      if (error) {
        throw error;
      }

      // Retorna o ID numérico
      return result;
    } catch (error) {
      console.warn("[Analytics] Failed to save search:", error.message);
      return null;
    }
  },

  async getSnapshot(id) {
    if (
      !import.meta.env.VITE_SUPABASE_URL ||
      !import.meta.env.VITE_SUPABASE_ANON_KEY
    ) {
      return null;
    }

    try {
      const { data, error } = await supabase.rpc("obter_snapshot", {
        p_id: parseInt(id),
      });
      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      console.warn("[Analytics] Failed to get snapshot:", error.message);
      return null;
    }
  },

  async getSnapshotByDate({ path, provider, host }, dateString) {
    if (
      !import.meta.env.VITE_SUPABASE_URL ||
      !import.meta.env.VITE_SUPABASE_ANON_KEY
    ) {
      return null;
    }

    try {
      // Most recent snapshot up to the end of that day, in a fixed timezone on
      // the server (supabase-migrations/buscar_snapshot_por_data.sql): the same
      // link shows the same record in any timezone. Used to send the browser's.
      const { data, error } = await supabase.rpc("buscar_snapshot_por_data", {
        p_repo_name: path,
        p_date: dateString,
        p_provider: provider,
        p_host: host,
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      console.warn(
        "[Analytics] Failed to get snapshot by date:",
        error.message,
      );
      return null;
    }
  },

  // Route that failed to load or render. Only the kind: no path, no message (the URL can hold a class).
  trackRouteError(kind) {
    try {
      ReactGA.event({ category: "Error", action: `Route ${kind}` });
    } catch {
      // monitoring must never break the error page
    }
  },

  trackExport() {
    ReactGA.event({ category: "Engagement", action: "Download PDF" });
  },

  /**
   * Histórico de um repositório para a Timeline e o Benchmark: a última análise de cada dia,
   * com um full_report só dos campos que as duas leem (supabase-migrations/get_repo_history_summary.sql).
   * @param {string} repoName - Caminho do repositório (ex: 'facebook/react', 'grupo/sub/projeto')
   * @param {{provider: string, host: string}} platform
   */
  async getRepoHistory(repoName, { provider, host }) {
    if (
      !import.meta.env.VITE_SUPABASE_URL ||
      !import.meta.env.VITE_SUPABASE_ANON_KEY
    ) {
      return null;
    }

    try {
      const { data, error } = await supabase.rpc("get_repo_history_summary", {
        p_repo_name: repoName,
        p_provider: provider,
        p_host: host,
      });

      if (error) {
        throw error;
      }

      return data;
    } catch (error) {
      console.warn("[Analytics] Failed to get repo history:", error.message);
      return null;
    }
  },

  /**
   * History rows of several names of the same repo (renames: old + canonical),
   * case-insensitively deduplicated like get_repo_history_summary's LOWER(). Throws
   * when every lookup failed, so "Supabase unavailable" doesn't read as
   * "no history".
   */
  async getMergedHistory(names, platform) {
    const unique = [...new Set(names.filter(Boolean).map((n) => n.toLowerCase()))];
    const results = await Promise.all(unique.map((name) => this.getRepoHistory(name, platform)));
    if (unique.length > 0 && results.every((r) => r === null)) {
      throw new Error("HISTORY_UNAVAILABLE");
    }
    return results.flat().filter(Boolean);
  },
};

export default analytics;
