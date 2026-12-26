// The 66 books of the Bible, in order, with testament and section.
// Used by the bank build script and by the app's filters (spec sections 6 and 13).
// `code` is the eBible.org VPL book code used in the WEB source text.

export type Testament = 'OT' | 'NT';

export type SectionCode =
  | 'law'
  | 'history'
  | 'poetry'
  | 'major'
  | 'minor'
  | 'gospels'
  | 'acts'
  | 'letters'
  | 'revelation';

export interface SectionInfo {
  code: SectionCode;
  name: string;
  testament: Testament;
}

// Section names shown to teachers. Kept here (not in strings.ts) because they
// are Bible data; translations can map them by `code`.
export const SECTIONS: SectionInfo[] = [
  { code: 'law', name: 'Law', testament: 'OT' },
  { code: 'history', name: 'History', testament: 'OT' },
  { code: 'poetry', name: 'Poetry and Wisdom', testament: 'OT' },
  { code: 'major', name: 'Major Prophets', testament: 'OT' },
  { code: 'minor', name: 'Minor Prophets', testament: 'OT' },
  { code: 'gospels', name: 'Gospels', testament: 'NT' },
  { code: 'acts', name: 'Acts', testament: 'NT' },
  { code: 'letters', name: 'Letters', testament: 'NT' },
  { code: 'revelation', name: 'Revelation', testament: 'NT' },
];

export interface BookInfo {
  name: string;
  code: string;
  section: SectionCode;
  aliases?: string[];
}

const b = (name: string, code: string, section: SectionCode, aliases?: string[]): BookInfo => ({
  name,
  code,
  section,
  aliases,
});

export const BOOKS: BookInfo[] = [
  b('Genesis', 'GEN', 'law'),
  b('Exodus', 'EXO', 'law'),
  b('Leviticus', 'LEV', 'law'),
  b('Numbers', 'NUM', 'law'),
  b('Deuteronomy', 'DEU', 'law'),
  b('Joshua', 'JOS', 'history'),
  b('Judges', 'JDG', 'history'),
  b('Ruth', 'RUT', 'history'),
  b('1 Samuel', '1SA', 'history'),
  b('2 Samuel', '2SA', 'history'),
  b('1 Kings', '1KI', 'history'),
  b('2 Kings', '2KI', 'history'),
  b('1 Chronicles', '1CH', 'history'),
  b('2 Chronicles', '2CH', 'history'),
  b('Ezra', 'EZR', 'history'),
  b('Nehemiah', 'NEH', 'history'),
  b('Esther', 'EST', 'history'),
  b('Job', 'JOB', 'poetry'),
  b('Psalms', 'PSA', 'poetry', ['Psalm']),
  b('Proverbs', 'PRO', 'poetry'),
  b('Ecclesiastes', 'ECC', 'poetry'),
  b('Song of Solomon', 'SOL', 'poetry', ['Song of Songs']),
  b('Isaiah', 'ISA', 'major'),
  b('Jeremiah', 'JER', 'major'),
  b('Lamentations', 'LAM', 'major'),
  b('Ezekiel', 'EZE', 'major'),
  b('Daniel', 'DAN', 'major'),
  b('Hosea', 'HOS', 'minor'),
  b('Joel', 'JOE', 'minor'),
  b('Amos', 'AMO', 'minor'),
  b('Obadiah', 'OBA', 'minor'),
  b('Jonah', 'JON', 'minor'),
  b('Micah', 'MIC', 'minor'),
  b('Nahum', 'NAH', 'minor'),
  b('Habakkuk', 'HAB', 'minor'),
  b('Zephaniah', 'ZEP', 'minor'),
  b('Haggai', 'HAG', 'minor'),
  b('Zechariah', 'ZEC', 'minor'),
  b('Malachi', 'MAL', 'minor'),
  b('Matthew', 'MAT', 'gospels'),
  b('Mark', 'MAR', 'gospels'),
  b('Luke', 'LUK', 'gospels'),
  b('John', 'JOH', 'gospels'),
  b('Acts', 'ACT', 'acts'),
  b('Romans', 'ROM', 'letters'),
  b('1 Corinthians', '1CO', 'letters'),
  b('2 Corinthians', '2CO', 'letters'),
  b('Galatians', 'GAL', 'letters'),
  b('Ephesians', 'EPH', 'letters'),
  b('Philippians', 'PHI', 'letters'),
  b('Colossians', 'COL', 'letters'),
  b('1 Thessalonians', '1TH', 'letters'),
  b('2 Thessalonians', '2TH', 'letters'),
  b('1 Timothy', '1TI', 'letters'),
  b('2 Timothy', '2TI', 'letters'),
  b('Titus', 'TIT', 'letters'),
  b('Philemon', 'PHM', 'letters'),
  b('Hebrews', 'HEB', 'letters'),
  b('James', 'JAM', 'letters'),
  b('1 Peter', '1PE', 'letters'),
  b('2 Peter', '2PE', 'letters'),
  b('1 John', '1JO', 'letters'),
  b('2 John', '2JO', 'letters'),
  b('3 John', '3JO', 'letters'),
  b('Jude', 'JUD', 'letters'),
  b('Revelation', 'REV', 'revelation'),
];

const SECTION_BY_CODE = new Map(SECTIONS.map((s) => [s.code, s]));
const BOOK_BY_NAME = new Map<string, BookInfo>();
for (const book of BOOKS) {
  BOOK_BY_NAME.set(book.name.toLowerCase(), book);
  for (const a of book.aliases ?? []) BOOK_BY_NAME.set(a.toLowerCase(), book);
}

export const testamentOf = (book: BookInfo): Testament => SECTION_BY_CODE.get(book.section)!.testament;

export interface ParsedReference {
  book: BookInfo;
  chapter: number;
  verseStart?: number;
  verseEnd?: number;
}

// Parses references as written in the bank: "Genesis 6:13", "Matthew 9:20 to 22", "Psalm 23".
export function parseReference(ref: string): ParsedReference | null {
  const m = /^(.+?) (\d+)(?::(\d+)(?: to (\d+))?)?$/.exec(ref.trim());
  if (!m) return null;
  const book = BOOK_BY_NAME.get(m[1].toLowerCase());
  if (!book) return null;
  const chapter = Number(m[2]);
  const verseStart = m[3] ? Number(m[3]) : undefined;
  const verseEnd = m[4] ? Number(m[4]) : verseStart;
  if (verseStart !== undefined && verseEnd !== undefined && verseEnd < verseStart) return null;
  return { book, chapter, verseStart, verseEnd };
}
