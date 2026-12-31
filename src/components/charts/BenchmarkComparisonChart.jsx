import { useMemo } from 'react';
import { Bar } from 'react-chartjs-2';
import { usePlatformTranslation } from '../../lib/platformText.js';
import { shortRepoName } from '../../utils/repoRef.js';
import useChartTheme from '../../hooks/useChartTheme';
import { createBaseChartOptions } from '../../lib/chartDefaults';
import { intlLocale } from '../../i18n.js';
import { withAlpha } from '../../utils/colors.js';

const datasetConfigs = {
  popularity: [
    {
      labelKey: 'stats.stars',
      fallback: 'Stars',
      accessor: (repo) => repo.stars,
      alpha: 0.5,
    },
    {
      labelKey: 'stats.forks',
      fallback: 'Forks',
      accessor: (repo) => repo.forks,
      alpha: 0.375,
    },
  ],
  velocity: [
    {
      labelKey: 'stats.openIssues',
      fallback: 'Open Issues',
      accessor: (repo) => repo.openIssues,
      alpha: 0.5,
    },
    {
      labelKey: 'stats.closedIssues',
      fallback: 'Closed Issues',
      accessor: (repo) => repo.closedIssues,
      alpha: 0.375,
    },
  ],
  quality: [
    {
      labelKey: 'benchmark.leadTimeDays',
      fallback: 'Lead Time (days)',
      accessor: (repo) => repo.leadTime,
      alpha: 0.5,
    },
    {
      labelKey: 'stats.codeChurn',
      fallback: 'Code Churn',
      accessor: (repo) => repo.codeChurnRatio,
      alpha: 0.375,
    },
  ],
};

/**
 * Gráfico de barras comparativo com suporte a múltiplas categorias de métricas
 * Categorias: popularity (Stars/Forks), velocity (Open/Closed Issues), quality (Lead Time/Code Churn)
 */
export default function BenchmarkComparisonChart({ repos, metricCategory = 'popularity' }) {
  const { t, i18n } = usePlatformTranslation();
  const chartTheme = useChartTheme();

  const categoryTitles = {
    popularity: t('benchmark.categoryPopularity', 'Popularidade'),
    velocity: t('benchmark.categoryVelocity', 'Velocidade'),
    quality: t('benchmark.categoryQuality', 'Qualidade'),
  };

  // Computed inline so the memo depends on the primitive metricCategory, not a derived reference.
  const chartData = useMemo(() => {
    const activeConfigs = datasetConfigs[metricCategory] || datasetConfigs.popularity;
    return {
      labels: repos?.map((repo) => shortRepoName(repo.fullName)) ?? [],
      datasets: activeConfigs.map((config) => ({
        label: t(config.labelKey, config.fallback),
        data: repos?.map(config.accessor) ?? [],
        backgroundColor: repos?.map((repo) => withAlpha(repo.color, config.alpha)) ?? [],
        borderColor: repos?.map((repo) => repo.color) ?? [],
        borderWidth: 2,
      })),
    };
  }, [repos, metricCategory, t]);

  const chartOptions = useMemo(
    () =>
      createBaseChartOptions(chartTheme, {
        plugins: {
          legend: { display: true, labels: { usePointStyle: false } },
          tooltip: {
            callbacks: {
              label: (context) => {
                const label = context.dataset.label || '';
                const value = metricCategory === 'quality'
                  ? context.parsed.y.toLocaleString(intlLocale(i18n.language), { maximumFractionDigits: 2 })
                  : context.parsed.y.toLocaleString(intlLocale(i18n.language));
                return `${label}: ${value}`;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: { maxRotation: 45, minRotation: 45, font: { size: 10 } },
            grid: { display: false },
          },
          y: {
            ticks: {
              callback: (value) =>
                metricCategory === 'quality'
                  ? value.toLocaleString(intlLocale(i18n.language), { maximumFractionDigits: 1 })
                  : value.toLocaleString(intlLocale(i18n.language)),
            },
          },
        },
      }),
    [chartTheme, metricCategory, i18n.language],
  );

  if (!repos || repos.length === 0) {
    return null;
  }

  return (
    <div className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-xs p-6">
      <h3 className="text-lg font-semibold text-shark dark:text-white mb-4">
        {t('benchmark.comparisonChart', 'Comparação de Métricas')} — {categoryTitles[metricCategory]}
      </h3>
      {chartData.datasets.every((d) => d.data.every((v) => v == null)) ? (
        // Old snapshots: these metrics weren't recorded with the current method
        <p className="text-sm text-gray-500 dark:text-slate-400 py-12 text-center">{t('benchmark.notRecorded')}</p>
      ) : (
        <div style={{ height: '400px' }}>
          <Bar data={chartData} options={chartOptions} />
        </div>
      )}
    </div>
  );
}
