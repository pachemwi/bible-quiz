// All interface text lives here so other languages can be added later (spec §15.6).
// Add new keys here; never write user-facing text directly in components.
// Use {name} for values filled in at run time: t('key', { n: 5 }).
export const en = {
  appName: 'Bible Quiz Bank',
  tagline: 'Bible questions for Sunday school, with or without internet.',

  // Tabs
  tabPlay: 'Play',
  tabBank: 'Bank',
  tabAdd: 'Add',
  tabResults: 'Results',
  tabSettings: 'Settings',
  mainNav: 'Main menu',

  // App status
  offlineReady: 'Ready to use without internet.',
  offlinePreparing: 'Saving the app for use without internet…',
  updateReady: 'A new version of the app is ready.',
  updateNow: 'Update now',
  loading: 'Loading…',
  bankFailed: 'The questions could not be loaded. Close the app and open it again.',

  // Play
  playIntro: 'Choose questions and a way to play.',
  bankSummary: '{n} questions ready, including {own} of your own.',
  comingSoon: 'Coming soon',
  comingSoonGames: 'Ways to play are being built. You can try the game screen now.',
  tryGameScreen: 'Try the game screen',

  // Backup reminder
  backupDueTitle: 'Back up your work',
  backupDueBody: 'You have new questions, quizzes or results since your last backup. Save a backup so nothing is lost if this phone clears its data.',
  backupNow: 'Back up now',
  later: 'Later',

  // Game
  endGame: 'End game',
  gamePlaceholder: 'Questions will appear here in large text that can be read at arm’s length.',

  // Bank / Add / Results placeholders
  bankIntro: 'Search, filter and choose questions.',
  addIntro: 'Add your own questions one at a time or paste many at once.',
  resultsIntro: 'Scores and topics to revise.',

  // Settings
  settingsBackupTitle: 'Backup and restore',
  settingsBackupBody: 'A backup saves your own questions, quizzes, favourites, results and settings to a file. Restore adds them back without deleting anything already on this phone.',
  lastBackup: 'Last backup: {date}',
  neverBackedUp: 'No backup yet.',
  restoreFromFile: 'Restore from a file',
  backupSaved: 'Backup saved.',
  backupShared: 'Backup ready. Choose where to keep it, for example Files, Drive or WhatsApp.',
  backupCancelled: 'Backup cancelled.',
  backupFailed: 'The backup could not be made. Please try again.',
  restoreDone: 'Restore finished: {added} added, {updated} updated, {kept} already up to date.',
  restoreNotBackup: 'This file is not a Bible Quiz backup.',
  restoreNewerFormat: 'This backup was made by a newer version of the app. Update the app, then try again.',
  restoreFailed: 'The file could not be restored. Nothing on this phone was changed.',
  settingsStorageTitle: 'Storage on this phone',
  storageKept: 'This phone has agreed to keep your questions and results.',
  storageNotKept: 'This phone may clear app data when space is low or the app is not used for a while. Back up often.',
  settingsAboutTitle: 'About',
  aboutVersion: 'App version {app} · Question bank version {bank}',
  aboutWeb: 'Bible passages: World English Bible (WEB), public domain.',
  aboutNkjv: 'Quotations in questions are from the New King James Version (NKJV).',
} as const;

export type StringKey = keyof typeof en;

export const t = (key: StringKey, vars?: Record<string, string | number>): string => {
  let s: string = en[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
};

export const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
