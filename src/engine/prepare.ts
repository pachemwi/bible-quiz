// Turns a stored question into what a learner sees, following the rules in
// spec section 4, and marks the learner's answer.
import type { Question, QuestionType } from '../bank/types.ts';
import { shuffle, shuffleUntil, type Rng, defaultRng } from './random.ts';

export type Prepared =
  | { kind: 'choice'; q: Question; choices: string[] }
  | { kind: 'whoami'; q: Question; clues: string[]; choices: string[] }
  | { kind: 'order'; q: Question; correct: string[]; items: string[] }
  | { kind: 'match'; q: Question; pairs: [string, string][]; left: string[]; right: string[] }
  | { kind: 'short'; q: Question }
  | { kind: 'rapid'; q: Question; items: string[] };

export const CHOICE_KINDS: QuestionType[] = ['mc', 'who', 'dyk', 'tf', 'fill', 'where', 'riddle', 'find', 'book', 'pic', 'odd', 'num'];

export const splitList = (s: string) => s.split(';').map((x) => x.trim()).filter(Boolean);

export const matchPairs = (answer: string): [string, string][] =>
  splitList(answer).map((p) => {
    const [l, r] = p.split('=');
    return [l.trim(), (r ?? '').trim()];
  });

const firstWord = (s: string) => s.trim().split(/\s+/)[0].toLowerCase();

/**
 * Wrong choices for Who am I?: other Who am I? characters of the same gender
 * (spec section 4, rule 3), never two that share a first name, so "Mary" and
 * "Mary Magdalene" are not offered together.
 */
export function whoamiChoices(q: Question, pool: readonly Question[], rng: Rng = defaultRng): string[] {
  const used = new Set([firstWord(q.answer)]);
  const picked: string[] = [];
  const candidates = shuffle(
    pool.filter((p) => p.type === 'whoami' && p.id !== q.id && p.answer !== q.answer && (!q.gender || p.gender === q.gender)),
    rng,
  );
  for (const c of candidates) {
    if (picked.length === 3) break;
    const fw = firstWord(c.answer);
    if (used.has(fw)) continue;
    used.add(fw);
    picked.push(c.answer);
  }
  return shuffle([q.answer, ...picked], rng);
}

export function prepare(q: Question, pool: readonly Question[], rng: Rng = defaultRng): Prepared {
  switch (q.type) {
    case 'tf':
      return { kind: 'choice', q, choices: ['True', 'False'] }; // fixed order (rule 1)
    case 'num':
      // ascending order (rule 1), worked out when the bank was built
      return { kind: 'choice', q, choices: q.choice_order ?? [q.answer, ...q.wrong] };
    case 'whoami':
      return { kind: 'whoami', q, clues: splitList(q.question), choices: whoamiChoices(q, pool, rng) };
    case 'order': {
      const correct = splitList(q.answer);
      const same = (a: string[]) => a.every((x, i) => x === correct[i]);
      return { kind: 'order', q, correct, items: shuffleUntil(correct, same, rng) }; // never solved (rule 2)
    }
    case 'match': {
      const pairs = matchPairs(q.answer);
      const left = shuffle(pairs.map((p) => p[0]), rng);
      const partner = new Map(pairs);
      // No right-hand item may sit beside its partner, so it never looks solved (rule 2).
      const solvedAnywhere = (r: string[]) => r.some((x, i) => partner.get(left[i]) === x);
      const right = shuffleUntil(pairs.map((p) => p[1]), solvedAnywhere, rng);
      return { kind: 'match', q, pairs, left, right };
    }
    case 'short':
      return { kind: 'short', q };
    case 'rapid':
      return { kind: 'rapid', q, items: splitList(q.answer) };
    default:
      return { kind: 'choice', q, choices: shuffle([q.answer, ...q.wrong], rng) }; // rule 1
  }
}

// ---------- marking ----------

export type Response =
  | { kind: 'choice'; choice: string }
  | { kind: 'order'; order: string[] }
  | { kind: 'match'; pairs: Record<string, string> } // left -> chosen right
  | { kind: 'self'; right: boolean } // short answer, marked by the learner
  | { kind: 'rapid'; ticked: string[] };

export interface Marked {
  correct: boolean;
  /** For match and rapid: how many parts were right. */
  partsRight?: number;
  partsTotal?: number;
}

export function mark(p: Prepared, r: Response): Marked {
  if ((p.kind === 'choice' || p.kind === 'whoami') && r.kind === 'choice') {
    return { correct: r.choice === p.q.answer };
  }
  if (p.kind === 'order' && r.kind === 'order') {
    return { correct: r.order.length === p.correct.length && r.order.every((x, i) => x === p.correct[i]) };
  }
  if (p.kind === 'match' && r.kind === 'match') {
    const right = p.pairs.filter(([l, rr]) => r.pairs[l] === rr).length;
    return { correct: right === p.pairs.length, partsRight: right, partsTotal: p.pairs.length };
  }
  if (p.kind === 'short' && r.kind === 'self') return { correct: r.right };
  if (p.kind === 'rapid' && r.kind === 'rapid') {
    const n = r.ticked.filter((x) => p.items.includes(x)).length;
    return { correct: n > 0, partsRight: n, partsTotal: p.items.length };
  }
  throw new Error(`Response ${r.kind} does not fit question kind ${p.kind}`);
}
