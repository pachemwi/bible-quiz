// All interface text lives here so other languages can be added later (spec §15.6).
// Add new keys here; never write user-facing text directly in components.
export const en = {
  appName: 'Bible Quiz Bank',
  tagline: 'Bible questions for Sunday school, with or without internet.',
  stage0Ready: 'The app is installed and running.',
  offlineReady: 'Ready to use without internet.',
  offlinePreparing: 'Saving the app for use without internet…',
  storageKept: 'Your questions and results will be kept on this phone.',
  storageNotKept: 'This phone may clear app data when space is low. Use Backup often.',
  updateNow: 'A new version is ready. Update now',
  bankLoaded: 'questions ready, with',
  passagesLoaded: 'Bible passages to read (WEB).',
  bankFailed: 'The questions could not be loaded.',
} as const;

export type StringKey = keyof typeof en;

export const t = (key: StringKey): string => en[key];
