import { usePlatformTranslation } from '../../lib/platformText.js';
import { shortRepoName } from '../../utils/repoRef.js';
import { formatters } from '../../utils/formatters.js';
import { intlLocale } from '../../i18n.js';

export function BenchmarkHealthBars({ repos }) {
  const { t, i18n } = usePlatformTranslation();

  return (
    <div className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-xs p-6">
      <h4 className="text-md font-semibold text-shark dark:text-white mb-4">
        {t('benchmark.healthComparison', 'Health Score')}
      </h4>
      <div className="space-y-3">
        {repos.map((repo) => (
          <div key={repo.fullName} className="flex items-center gap-3">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: repo.color }}
            ></span>
            <div className="grow">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-700 dark:text-slate-300 truncate max-w-[200px]" title={repo.fullName}>
                  {shortRepoName(repo.fullName)}
                </span>
                <span className="font-semibold text-shark dark:text-white">
                  {formatters.formatPercent(repo.healthScore, intlLocale(i18n.language))}
                </span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-slate-700 rounded-full h-2">
                <div
                  className="h-2 rounded-full transition-all"
                  style={{
                    width: `${repo.healthScore ?? 0}%`,
                    backgroundColor: repo.color,
                  }}
                ></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
