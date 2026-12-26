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

  // Setup (Practice and Flash cards)
  practiceTitle: 'Practice',
  practiceDesc: 'Answer questions on your own. The app marks each answer and shows what to study again.',
  flashTitle: 'Flash cards',
  flashDesc: 'The question is on the front, and the answer, reference and explanation are on the back.',
  setupType: 'Question type',
  allTypes: 'All types',
  setupLevel: 'Level',
  anyLevel: 'Any level',
  level1: 'Easy',
  level2: 'Medium',
  level3: 'Hard',
  setupCount: 'Number of questions',
  yourName: 'Your name (optional)',
  nameHint: 'Use a first name only.',
  start: 'Start',
  matching: '{n} questions match.',
  noneMatch: 'No questions match. Choose another type or level.',

  // Asking a question
  progress: 'Question {i} of {n}',
  scoreSoFar: 'Score: {right}',
  nkjv: 'NKJV',
  pictureLabel: 'Picture',
  whoamiPrompt: 'Who am I?',
  clueN: 'Clue {i}',
  nextClue: 'Show the next clue',
  orderHelp: 'Tap the items in the right order, first to last.',
  matchHelp: 'Tap an item on the left, then its partner on the right. Tap a joined item to undo it.',
  pairN: 'Pair {n}',
  undo: 'Undo',
  startAgain: 'Start again',
  check: 'Check my answer',
  shortPrompt: 'Think of your answer, or say it aloud. Then look at the model answer.',
  showModel: 'Show the model answer',
  modelAnswer: 'Model answer',
  selfMarkAsk: 'Was your answer right?',
  iWasRight: 'Yes, I was right',
  iWasWrong: 'No, not this time',

  // Feedback (spec section 4, rule 4)
  right: 'Right!',
  wrong: 'Not quite.',
  partsRight: '{right} of {total} right.',
  theAnswer: 'The answer',
  yourChoice: 'Your answer',
  correctChoice: 'Right answer',
  readVerse: 'Read the verse',
  closeVerse: 'Close',
  verseCredit: 'World English Bible (WEB)',
  verseNote: 'Questions may quote the NKJV, so some words can differ.',
  verseMissing: 'This passage is not available offline.',
  next: 'Next question',
  finish: 'See my score',

  // End of practice
  practiceDone: 'Practice finished',
  yourScore: '{name}You got {right} out of {total}.',
  studyAgain: 'Questions to study again',
  allRight: 'Well done! You got every question right.',
  playAgain: 'Practise again',
  backHome: 'Back to Play',
  noSession: 'This game has ended.',

  // Flash cards
  showAnswer: 'Show the answer',
  showQuestion: 'Show the question',
  previous: 'Previous',
  cardN: 'Card {i} of {n}',
  flashDone: 'That was the last card.',
  nextCard: 'Next',
} as const;

// Names of the question types (spec section 4).
export const TYPE_NAMES: Record<string, string> = {
  mc: 'Multiple choice',
  who: 'Who said it?',
  dyk: 'Did you know?',
  tf: 'True or false',
  whoami: 'Who am I?',
  fill: 'Finish the verse',
  where: 'Where did it happen?',
  order: 'Put in order',
  match: 'Match the pairs',
  rapid: 'Rapid fire lists',
  riddle: 'Bible riddles',
  find: 'Find the Scripture',
  book: 'Which book?',
  short: 'Short answer',
  pic: 'Picture quiz',
  odd: 'Odd one out',
  num: 'Bible numbers',
};

export type StringKey = keyof typeof en;

export const t = (key: StringKey, vars?: Record<string, string | number>): string => {
  let s: string = en[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
};

export const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
