import { describe, it, expect } from 'vitest';
import { notSavedKey } from './shareStatus.js';
import pt from '../locales/pt.json';
import en from '../locales/en.json';

describe('notSavedKey', () => {
  it.each([
    ['private repository', { private: true, busFactorAnalysis: { partial: true } }, 'notSavedPrivate'],
    ['public GitLab project with members-only parts', { provider: 'gitlab', membersOnly: true, busFactorAnalysis: { partial: true } }, 'notSavedMembersOnly'],
    ['GitLab project past the commit cap', { provider: 'gitlab', busFactorAnalysis: { partial: true } }, 'notSavedContributors'],
    ['contributor statistics not ready', { provider: 'github', busFactorAnalysis: { partial: true } }, 'notSavedContributors'],
    ['same, with an unrelated warning', { busFactorAnalysis: { partial: true }, _warnings: ['branches'] }, 'notSavedContributors'],
    ['failed indicators', { busFactorAnalysis: { partial: false }, _warnings: ['openIssues'] }, 'errorNotSaved'],
    ['the save itself failed', { busFactorAnalysis: { partial: false } }, 'errorNoData'],
  ])('%s', (_name, data, key) => {
    expect(notSavedKey(data)).toBe(`share.${key}`);
    expect(pt.share[key]).toBeTruthy();
    expect(en.share[key]).toBeTruthy();
  });
});
