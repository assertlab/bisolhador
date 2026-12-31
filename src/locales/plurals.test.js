import { describe, it, expect } from 'vitest';
import i18next from 'i18next';
import pt from './pt.json';
import en from './en.json';
import reportPt from './report.pt.json';
import reportEn from './report.en.json';

const resources = { pt: { translation: { ...pt, ...reportPt } }, en: { translation: { ...en, ...reportEn } } };
const i18n = i18next.createInstance();
await i18n.init({ resources, lng: 'pt', fallbackLng: 'pt', interpolation: { escapeValue: false } });

describe('counts agree with the number', () => {
  it.each([
    ['timeline.dataPointsDays', '1 dia com', '2 dias com', '1 day with', '2 days with'],
    ['maturity.badges.zombies', '1 Branch Zumbi detectada', '2 Branches Zumbis detectadas', '1 Zombie Branch D', '2 Zombie Branches D'],
    ['charts.commitActivity.title', 'última semana', 'últimas 2 semanas', 'last week', 'last 2 weeks'],
    ['charts.weekdays.tooltipLabel', '1 commit', '2 commits', '1 commit', '2 commits'],
    ['stats.practiceUnavailable.tagsNoToken', '1 tag no', '2 tags no', '1 tag on', '2 tags on'],
    ['benchmark.partialError', '1 repositório sem', '2 repositórios sem', '1 repository without', '2 repositories without'],
    ['report.repo.moreContributors', '1 contribuidor fora', '2 contribuidores fora', '1 more contributor not', '2 more contributors not'],
  ])('%s', (key, pt1, pt2, en1, en2) => {
    const text = (lng, count, options) => i18n.t(key, { lng, count, day: 'x', ...options });
    expect([text('pt', 1), text('pt', 2), text('en', 1), text('en', 2)]).toEqual([pt1, pt2, en1, en2].map((s) => expect.stringContaining(s)));
  });

  it('the GitLab variants too, and a day without commits stays plural in Portuguese', () => {
    expect(i18n.t('stats.practiceUnavailable.noStableTags', { lng: 'pt', count: 1, context: 'gitlab' })).toContain('1 tag no GitLab');
    expect(i18n.t('benchmark.partialError', { lng: 'en', count: 2, context: 'gitlab' })).toMatch(/^2 repositories .*On GitLab/);
    expect(i18n.t('charts.weekdays.tooltipLabel', { lng: 'pt', count: 0, day: 'x' })).toBe('x: 0 commits');
  });
});
