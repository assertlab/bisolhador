import { usePlatformTranslation } from '../lib/platformText.js';
import { formatters } from '../utils/formatters.js';
import { Tooltip } from './Tooltip.jsx';
import { GuideLink } from './GuideLink.jsx';
import { intlLocale } from '../i18n.js';

export function StatCard({ title, value, subValue, icon, type = 'default', tooltipText, guideId }) {
  const { i18n } = usePlatformTranslation();
  // Cores dinâmicas baseadas no tipo de alerta (para o futuro)
  const valueColor = type === 'alert' ? 'text-coral' : 'text-gray-900 dark:text-white';

  return (
    <div className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-xs p-6 flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden">

      {/* Cabeçalho do Card */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
          {title}
          {tooltipText && (
            <Tooltip text={tooltipText}>
              <svg className="w-4 h-4 text-gray-300 dark:text-slate-500 hover:text-gray-500 dark:hover:text-slate-400 cursor-help" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
            </Tooltip>
          )}
        </h3>

        {/* Ícone opcional no canto */}
        {icon && (
          <div className="text-ocean bg-ocean/10 p-2 rounded-lg">
            {icon}
          </div>
        )}
      </div>

      {/* Valor Principal */}
      <div className={`text-3xl font-bold ${valueColor} tracking-tight`}>
        {/* Strings are rendered as given (lead time "7,7 horas", ratio "1,95",
            "N/A"): formatNumber parsed "1,95" as 1 and dropped the unit of
            "7.7 hours". Numbers are formatted here. */}
        {typeof value === 'string' ? value : formatters.formatNumber(value, intlLocale(i18n.language))}
      </div>

      {/* Valor Secundário (Ex: Taxa de Resolução) */}
      {subValue && (
        <div className="mt-2 text-xs font-medium text-gray-500 dark:text-slate-400 bg-gray-100 dark:bg-slate-700 inline-block px-2 py-1 rounded-sm self-start">
          {subValue}
        </div>
      )}
      {guideId && <GuideLink id={guideId} className="mt-3 self-start" />}
    </div>
  );
}
