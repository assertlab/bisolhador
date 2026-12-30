import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = dirname(fileURLToPath(import.meta.url));
// `import … from './x'`, `import './x'` and `export … from './x'`; dynamic `import('./x')` is left out on purpose
const STATIC_IMPORT = /^\s*(?:import|export)\s(?:[^'"();]*?\sfrom\s*)?['"](\.[^'"]+)['"]/gm;

const resolveModule = (from, specifier) => {
  const base = resolve(dirname(from), specifier);
  return [base, `${base}.js`, `${base}.jsx`, `${base}/index.js`].find((f) => statSync(f, { throwIfNoEntry: false })?.isFile());
};

// Every module reachable from main.jsx through static imports, i.e. what every page downloads
function entryModules() {
  const seen = new Set();
  const queue = [resolve(SRC, 'main.jsx')];
  while (queue.length > 0) {
    const file = queue.pop();
    if (!file || seen.has(file)) continue;
    seen.add(file);
    if (!/\.jsx?$/.test(file)) continue;
    for (const [, specifier] of readFileSync(file, 'utf8').matchAll(STATIC_IMPORT)) queue.push(resolveModule(file, specifier));
  }
  return [...seen].map((f) => relative(SRC, f));
}

describe('entry chunk', () => {
  const modules = entryModules();

  it('follows the static imports down to the settings modal', () => {
    expect(modules).toEqual(expect.arrayContaining(['App.jsx', 'services/analytics.js', 'components/SettingsModal.jsx']));
  });

  it('keeps the platform services and the pages out of the entry', () => {
    expect(modules.filter((m) => /^(pages|report)\/|^services\/(github|gitlab)Service\.js$|^services\/providers\//.test(m))).toEqual([]);
  });
});
