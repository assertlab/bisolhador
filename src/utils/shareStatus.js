/**
 * Why a live analysis has no permalink (searchId null), as a text key.
 * The reasons mirror the persistence blockers in useRepository.js.
 */
export function notSavedKey(data) {
  if (data.private) return 'share.notSavedPrivate';
  if (data.membersOnly) return 'share.notSavedMembersOnly';
  // GitLab: past the yearly commit cap (its own text, notSavedContributors_gitlab).
  // Always a blocker, and it raises no warning: before the warnings, which may be about
  // something that doesn't block (GitHub answers 202 while it recomputes, e.g. after a push).
  if (data.busFactorAnalysis?.partial) return 'share.notSavedContributors';
  if (data._warnings?.length) return 'share.errorNotSaved';
  return 'share.errorNoData';
}
