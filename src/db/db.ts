// On-device storage (spec sections 13 and 14), in IndexedDB through Dexie.
//
// Design rule: the SUPPLIED bank is never copied into this database. It is read
// from the cached JSON file (see bank/load.ts). This database holds only the
// teacher's own data, so an app or bank update can never change or delete it
// (spec section 14.3).
//
// Every record carries `updatedAt` (ms since 1970). Restore and, later, sync use
// it to keep the newest copy of each item (spec section 14.4–14.5).
import Dexie, { type EntityTable } from 'dexie';
import type { Question } from '../bank/types';
import type { TopicScores } from '../engine/results';

export interface OwnQuestion extends Question {
  updatedAt: number;
}

// Per-question marks (spec section 13 "Question marks"). One row per question id.
export interface QuestionMark {
  id: string;
  askedAt?: number; // last time shown in a quiz; cleared by "Start fresh"
  favourite?: boolean;
  hidden?: boolean;
  wrong?: boolean;
  updatedAt: number;
}

export interface Quiz {
  id: string;
  name: string;
  question_ids: string[];
  created_at: number;
  updatedAt: number;
}

export interface TeamScore {
  name: string;
  score: number;
}

export interface Result {
  id: string;
  played_at: number;
  mode: string;
  player_name?: string;
  right?: number;
  total?: number;
  topic_scores?: TopicScores;
  teams?: TeamScore[];
  updatedAt: number;
}

export interface SettingRow {
  key: string;
  value: unknown;
  updatedAt: number;
}

// The running game, saved after every action so a call or screen lock never
// loses scores (spec section 15.5). Built in Stage 5.
export interface SavedGame {
  id: 'current';
  state: unknown;
  updatedAt: number;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

export const db = new Dexie('bible-quiz') as Dexie & {
  ownQuestions: EntityTable<OwnQuestion, 'id'>;
  marks: EntityTable<QuestionMark, 'id'>;
  quizzes: EntityTable<Quiz, 'id'>;
  results: EntityTable<Result, 'id'>;
  settings: EntityTable<SettingRow, 'key'>;
  game: EntityTable<SavedGame, 'id'>;
  meta: EntityTable<MetaRow, 'key'>;
};

// Version 1 schema. Never edit an existing version; add db.version(2) with an
// upgrade function when the schema changes, so teachers' data is carried forward.
db.version(1).stores({
  ownQuestions: 'id, type, updatedAt',
  marks: 'id, favourite, hidden, wrong, askedAt, updatedAt',
  quizzes: 'id, name, updatedAt',
  results: 'id, played_at, player_name, updatedAt',
  settings: 'key, updatedAt',
  game: 'id',
  meta: 'key',
});

// Tables that a backup contains, in the order they are restored.
export const BACKUP_TABLES = ['ownQuestions', 'marks', 'quizzes', 'results', 'settings'] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

export const newId = (prefix: string) =>
  `${prefix}-${(crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`)}`;

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined;
}

export async function setMeta(key: string, value: unknown) {
  await db.meta.put({ key, value });
}

// Newest change to anything a backup would contain.
export async function lastDataChange(): Promise<number> {
  const latest = await Promise.all(
    BACKUP_TABLES.map((t) => (db[t] as unknown as EntityTable<{ id: string; updatedAt: number }, 'id'>).orderBy('updatedAt').last()),
  );
  return Math.max(0, ...latest.map((r) => r?.updatedAt ?? 0));
}
