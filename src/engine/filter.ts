// Choosing questions (spec section 6) and the bank screen filters (spec section 7).
// Pure functions, so they can be unit-tested against the real bank.
import type { Question, QuestionType, TopicCode, Level } from '../bank/types.ts';
import type { SectionCode, Testament } from '../bible/books.ts';
import { allowedIn, type Mode } from './modes.ts';
import { shuffle, type Rng, defaultRng } from './random.ts';

export interface MarkLike {
  askedAt?: number;
  favourite?: boolean;
  hidden?: boolean;
  wrong?: boolean;
}
export type MarksMap = ReadonlyMap<string, MarkLike>;

export interface QuizLike {
  id: string;
  name: string;
  question_ids: string[];
}

export type Source = 'all' | 'favourites' | 'quiz' | 'wrong';
export type AgeGroup = 'any' | '4-6' | '7-9' | '10-12' | 'teen' | 'adult';

export interface Filters {
  source: Source;
  quizId?: string;
  type: QuestionType | 'all';
  topic: TopicCode | 'all';
  age: AgeGroup;
  level: 0 | Level;
  testament: Testament | 'any';
  section: SectionCode | 'any';
  count: number;
  skipAsked: boolean;
}

export const DEFAULT_FILTERS: Filters = {
  source: 'all',
  type: 'all',
  topic: 'all',
  age: 'any',
  level: 0,
  testament: 'any',
  section: 'any',
  count: 10,
  skipAsked: false,
};

// Age group filter, by youngest suggested age (spec section 8 table).
export function ageMatches(age: AgeGroup, minAge: number): boolean {
  switch (age) {
    case '4-6': return minAge === 4;
    case '7-9': return minAge <= 7;
    case '10-12': return minAge >= 7 && minAge <= 10;
    case 'teen': return minAge >= 7;
    case 'adult': return minAge >= 10;
    default: return true;
  }
}

/**
 * Questions that match the teacher's choices, before the mode's own exclusions,
 * the count and the random order. Hidden questions are never offered for play.
 * A saved quiz keeps its own questions and order; the other filters do not apply.
 */
export function matching(all: readonly Question[], marks: MarksMap, quizzes: readonly QuizLike[], f: Filters): Question[] {
  if (f.source === 'quiz') {
    const quiz = quizzes.find((q) => q.id === f.quizId);
    if (!quiz) return [];
    const byId = new Map(all.map((q) => [q.id, q]));
    return quiz.question_ids.map((id) => byId.get(id)).filter((q): q is Question => !!q && !marks.get(q.id)?.hidden);
  }
  return all.filter((q) => {
    const m = marks.get(q.id);
    if (m?.hidden) return false;
    if (f.source === 'favourites' && !m?.favourite) return false;
    if (f.source === 'wrong' && !m?.wrong) return false;
    if (f.skipAsked && m?.askedAt) return false;
    if (f.type !== 'all' && q.type !== f.type) return false;
    if (f.topic !== 'all' && !q.topics.includes(f.topic)) return false;
    if (!ageMatches(f.age, q.min_age)) return false;
    if (f.level && q.level !== f.level) return false;
    if (f.testament !== 'any' && q.testament !== f.testament) return false;
    if (f.section !== 'any' && q.section !== f.section) return false;
    return true;
  });
}

/** How many of the matching questions a mode can use. */
export const countForMode = (list: readonly Question[], mode: Mode) => list.filter(allowedIn(mode)).length;

/** The questions to play: mode exclusions, then random order and count, except a saved quiz keeps its order. */
export function pick(list: readonly Question[], f: Filters, mode: Mode, rng: Rng = defaultRng): Question[] {
  const usable = list.filter(allowedIn(mode));
  if (f.source === 'quiz') return usable;
  return shuffle(usable, rng).slice(0, f.count);
}

// ---------- Question bank screen (spec section 7) ----------

export type BankShow = 'all' | 'favourites' | 'own' | 'hidden';

export interface BankFilters {
  search: string;
  type: QuestionType | 'all';
  topic: TopicCode | 'all';
  book: string; // '' for any
  level: 0 | Level;
  show: BankShow;
}

export const DEFAULT_BANK_FILTERS: BankFilters = { search: '', type: 'all', topic: 'all', book: '', level: 0, show: 'all' };

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'");

export function bankList(all: readonly Question[], marks: MarksMap, f: BankFilters): Question[] {
  const words = fold(f.search).split(/\s+/).filter(Boolean);
  return all.filter((q) => {
    const m = marks.get(q.id);
    if (f.show === 'hidden' ? !m?.hidden : m?.hidden) return false; // hidden ones appear only under "Hidden"
    if (f.show === 'favourites' && !m?.favourite) return false;
    if (f.show === 'own' && q.source !== 'own') return false;
    if (f.type !== 'all' && q.type !== f.type) return false;
    if (f.topic !== 'all' && !q.topics.includes(f.topic)) return false;
    if (f.book && q.book !== f.book) return false;
    if (f.level && q.level !== f.level) return false;
    if (words.length) {
      const hay = fold(`${q.question} ${q.answer} ${q.reference} ${q.explanation}`);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}
