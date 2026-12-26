// Setting up Competition in rounds, Points board and Spin and answer
// (spec sections 5.2–5.4). Pure functions.
import type { Question, QuestionType, TopicCode, Level } from '../bank/types.ts';
import { TOPIC_CODES } from '../bank/types.ts';
import { shuffle, type Rng, defaultRng } from './random.ts';

// ---------- Competition in rounds (spec 5.2) ----------

export interface Round {
  name: string;
  type: QuestionType;
  count: number;
  points: number;
  note?: string;
}

export const DEFAULT_ROUNDS: Round[] = [
  { name: 'Did you know?', type: 'dyk', count: 5, points: 1, note: 'Give teams time to discuss.' },
  { name: 'Multiple choice', type: 'mc', count: 10, points: 1 },
  { name: 'Who am I?', type: 'whoami', count: 5, points: 2 },
  { name: 'Finish the verse', type: 'fill', count: 5, points: 2 },
  { name: 'Rapid fire lists', type: 'rapid', count: 2, points: 1, note: '1 point for every correct name, 60 seconds for each team.' },
  { name: 'Bible challenge', type: 'find', count: 3, points: 3, note: 'Teams find the passage, read it and explain what it teaches.' },
];

/** Questions for each round, never repeating a question across rounds. */
export function buildRounds(pool: readonly Question[], rounds: readonly Round[], rng: Rng = defaultRng): Question[][] {
  const used = new Set<string>();
  return rounds.map((r) => {
    const picked = shuffle(pool.filter((q) => q.type === r.type && !used.has(q.id)), rng).slice(0, r.count);
    picked.forEach((q) => used.add(q.id));
    return picked;
  });
}

// ---------- Points board (spec 5.3) ----------

export const BOARD_VALUES = [100, 200, 300] as const; // easy, medium, hard
export const BOARD_COLUMNS = 5;

export interface Cell {
  topic: TopicCode;
  level: Level;
  value: number;
  qid?: string; // undefined when no question is available for this square
  used: boolean;
}

/** Five topics that have easy, medium and hard questions, most questions first. */
export function suggestBoardTopics(pool: readonly Question[]): TopicCode[] {
  const scored = TOPIC_CODES.map((topic) => {
    const byLevel = [1, 2, 3].map((l) => pool.filter((q) => q.level === l && q.topics.includes(topic)).length);
    return { topic, full: byLevel.every((n) => n > 0), min: Math.min(...byLevel), total: byLevel.reduce((a, b) => a + b, 0) };
  });
  scored.sort((a, b) => Number(b.full) - Number(a.full) || b.min - a.min || b.total - a.total);
  return scored.slice(0, BOARD_COLUMNS).map((s) => s.topic);
}

/** Fills the board, one question per square, never the same question twice. */
export function buildBoard(pool: readonly Question[], topics: readonly TopicCode[], rng: Rng = defaultRng): Cell[] {
  const used = new Set<string>();
  const cells: Cell[] = [];
  // Rows by value, so each row is filled across the topics.
  for (const [i, value] of BOARD_VALUES.entries()) {
    const level = (i + 1) as Level;
    for (const topic of topics) {
      const q = shuffle(pool.filter((x) => x.level === level && x.topics.includes(topic) && !used.has(x.id)), rng)[0];
      if (q) used.add(q.id);
      cells.push({ topic, level, value, qid: q?.id, used: false });
    }
  }
  return cells;
}

// ---------- Spin and answer (spec 5.4) ----------

export type WheelBy = 'type' | 'topic';

/** The wheel shows only the types (or topics) that still have questions. */
export function wheelSegments(pool: readonly Question[], asked: readonly string[], by: WheelBy): string[] {
  const left = pool.filter((q) => !asked.includes(q.id));
  const keys = new Set<string>();
  for (const q of left) {
    if (by === 'type') keys.add(q.type);
    else q.topics.forEach((t) => keys.add(t));
  }
  // Keep a stable order so the wheel does not jump around between spins.
  const order: readonly string[] = by === 'type' ? [...new Set(pool.map((q) => q.type))] : TOPIC_CODES;
  return order.filter((k) => keys.has(k));
}

export function questionForSegment(pool: readonly Question[], asked: readonly string[], by: WheelBy, segment: string, rng: Rng = defaultRng): Question | undefined {
  const left = pool.filter((q) => !asked.includes(q.id) && (by === 'type' ? q.type === segment : q.topics.includes(segment as TopicCode)));
  return shuffle(left, rng)[0];
}
