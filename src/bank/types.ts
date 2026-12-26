// Question bank types (spec sections 4, 8 and 13). Shared by the app and the build script.
import type { SectionCode, Testament } from '../bible/books.ts';

export const QUESTION_TYPES = [
  'mc', 'who', 'dyk', 'tf', 'whoami', 'fill', 'where', 'order', 'match',
  'rapid', 'riddle', 'find', 'book', 'short', 'pic', 'odd', 'num',
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const TOPIC_CODES = [
  'cr', 'ch', 'pl', 'mi', 'pa', 'je', 'di', 'pr', 'kj', 'wo',
  'ki', 'ps', 'bp', 'cl', 'pf', 'hs', 'sa', 'mv', 'gk',
] as const;
export type TopicCode = (typeof TOPIC_CODES)[number];

export type Level = 1 | 2 | 3;
export type MinAge = 4 | 7 | 10 | 13;

export interface Question {
  id: string;
  type: QuestionType;
  question: string;
  answer: string;
  wrong: string[];
  reference: string;
  explanation: string;
  level: Level;
  min_age: MinAge;
  topics: TopicCode[];
  translation?: string;
  picture?: string;
  points?: number;
  source: string;
  // Worked out from `reference` (spec section 13). Missing only on own questions with no reference.
  book?: string;
  testament?: Testament;
  section?: SectionCode;
  // Who am I? only: keeps men with men and women with women (spec section 4, rule 3).
  gender?: 'm' | 'f';
  // Bible numbers only: all four choices in ascending order (spec section 4, rule 1).
  choice_order?: string[];
}

export interface QuestionBank {
  version: number;
  built: string;
  count: number;
  questions: Question[];
}

export interface VerseFile {
  translation: string;
  credit: string;
  passages: Record<string, [number, string][]>;
}
