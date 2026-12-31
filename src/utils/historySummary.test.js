import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { toTimelinePoints } from './timelineData.js';
import { toBenchmarkRepo } from './benchmarkData.js';

// get_repo_history_summary returns only the report fields these two readers use. A field read here and
// missing from the SQL would silently show as "not measured", so the paths come from the SQL itself.
const sql = readFileSync(new URL('../../supabase-migrations/get_repo_history_summary.sql', import.meta.url), 'utf8');
const paths = [
  ...[...sql.matchAll(/v_report -> '(\w+)'/g)].map((m) => [m[1]]),
  ...[...sql.matchAll(/v_report #> '\{([\w,]+)\}'/g)].map((m) => m[1].split(',')),
];

function project(report) {
  const out = {};
  for (const path of paths) {
    const value = path.reduce((node, key) => node?.[key], report) ?? null;
    path.slice(0, -1).reduce((node, key) => (node[key] ??= {}), out);
    path.slice(0, -1).reduce((node, key) => node[key], out)[path.at(-1)] = value;
  }
  return out;
}

const REPORT = {
  subscribers: 5,
  language: 'JavaScript',
  metrics: { stars: 10, forks: 2, openIssues: 3, closedIssues: 4, leadTime: { method: 'median', medianHours: 48 }, divergence: { avg: 1.5 } },
  health: { score: 80 },
  codeReview: { method: 'approval' },
  codeChurn: { categoryKey: 'x', ratio: '1.2' },
  busFactor: { percentage: 60, topContributor: 'ana' },
  busFactorAnalysis: { window: '12m' },
};
const rows = (report) => [{ id: 1, created_at: '2026-12-01T12:00:00Z', full_report: report }];
const read = (report) => ({ timeline: toTimelinePoints(rows(report)), benchmark: toBenchmarkRepo({ fullName: 'o/r', color: '#000' }, rows(report)) });

describe('get_repo_history_summary', () => {
  it('has every report field the Timeline and the Benchmark read', () => {
    const full = read(REPORT);
    // The fixture has to fill every output, or a missing field would be null on both sides
    for (const values of [full.timeline[0], full.benchmark, full.benchmark.history[0]]) {
      for (const [key, value] of Object.entries(values)) expect(value, key).not.toBeNull();
    }
    expect(read(project(REPORT))).toEqual(full);
  });

  it.each([{ primaryLanguage: 'Go' }, { charts: { techStack: [{ language: 'Rust' }] } }])('keeps the language fallback %j', (fallback) => {
    const report = { ...REPORT, language: undefined, ...fallback };
    expect(read(report).benchmark.language).toBeTruthy();
    expect(read(project(report)).benchmark.language).toBe(read(report).benchmark.language);
  });
});
