// Take-home outputs (spec sections 5.9–5.11): homework for a week, WhatsApp quiz and
// printed quiz. Each question is laid out ONCE, with its letters fixed, and the
// same layout feeds both the question sheet and the answer key, so the letters
// always agree (acceptance test 8). Pure, so it can be unit-tested.
import type { Question } from '../bank/types.ts';
import { prepare } from './prepare.ts';
import type { Rng } from './random.ts';
import { defaultRng } from './random.ts';
import { t } from '../strings.ts';

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface Lettered {
  letter: string;
  text: string;
}

export interface SheetItem {
  n: number;
  q: Question;
  /** The question line, already worded for paper (for example "True or false: …"). */
  text: string;
  /** Who am I? clues. */
  clues?: string[];
  /** Lettered choices (also the items to put in order, and the right column to match). */
  choices?: Lettered[];
  /** Match the pairs: the left column, each to be joined to a letter. */
  left?: string[];
  /** An instruction under the question, for example "Write the letters in the right order." */
  hint?: string;
  /** Lines to leave for writing (printed sheet). */
  lines: number;
  /** The answer key entry, using the same letters. */
  answer: string;
}

const TEXT = {
  get tf() { return t('thTrueFalse'); },
  get whoami() { return t('thWhoAmI'); },
  get order() { return t('thOrder'); },
  get match() { return t('thMatch'); },
  get rapid() { return t('thRapid'); },
  get short() { return t('thShort'); },
};

const letter = (i: number) => LETTERS[i];
const lettered = (texts: string[]): Lettered[] => texts.map((text, i) => ({ letter: letter(i), text }));

/** Lays out one question for paper or text, fixing its letters. */
export function layout(q: Question, n: number, pool: readonly Question[], rng: Rng = defaultRng): SheetItem {
  const p = prepare(q, pool, rng);
  const base = { n, q, lines: 0 };
  switch (p.kind) {
    case 'choice': {
      if (q.type === 'tf') return { ...base, text: `${TEXT.tf}: ${q.question}`, lines: 1, answer: q.answer };
      const choices = lettered(p.choices);
      const right = choices.find((c) => c.text === q.answer)!;
      return { ...base, text: q.question, choices, answer: `${right.letter}. ${right.text}` };
    }
    case 'whoami': {
      const choices = lettered(p.choices);
      const right = choices.find((c) => c.text === q.answer)!;
      return { ...base, text: TEXT.whoami, clues: p.clues, choices, answer: `${right.letter}. ${right.text}` };
    }
    case 'order': {
      const choices = lettered(p.items);
      const seq = p.correct.map((x) => choices.find((c) => c.text === x)!.letter);
      return { ...base, text: q.question, choices, hint: TEXT.order, lines: 1, answer: `${seq.join(', ')} (${p.correct.join(', ')})` };
    }
    case 'match': {
      const choices = lettered(p.right);
      const pairs = new Map(p.pairs);
      const answer = p.left.map((l) => `${l} – ${choices.find((c) => c.text === pairs.get(l))!.letter}`).join('; ');
      return { ...base, text: q.question, left: p.left, choices, hint: TEXT.match, answer };
    }
    case 'rapid':
      return { ...base, text: q.question, hint: TEXT.rapid, lines: Math.min(Math.ceil(p.items.length / 2), 6), answer: p.items.join(', ') };
    case 'short':
      return { ...base, text: q.question, hint: TEXT.short, lines: 3, answer: q.answer };
  }
}

export const layoutAll = (qs: readonly Question[], pool: readonly Question[], rng: Rng = defaultRng) =>
  qs.map((q, i) => layout(q, i + 1, pool, rng));

// ---------- plain text (WhatsApp marks: *bold*, _italic_) ----------

// WhatsApp treats * and _ as marks; text with stray ones would turn bold by accident.
const clean = (s: string) => s.replace(/[*_~]/g, '');

/** The question part of one item, as WhatsApp text. */
export function itemText(it: SheetItem): string {
  const out = [`*${it.n}.* ${clean(it.text)}`];
  if (it.clues) it.clues.forEach((c, i) => out.push(`   ${i + 1}) ${clean(c)}`));
  if (it.left) {
    it.left.forEach((l) => out.push(`   • ${clean(l)} = ___`));
  }
  if (it.choices) it.choices.forEach((c) => out.push(`   ${c.letter}. ${clean(c.text)}`));
  if (it.hint) out.push(`   _${it.hint}_`);
  return out.join('\n');
}

export const answerText = (it: SheetItem, withRef = true) =>
  `*${it.n}.* ${clean(it.answer)}${withRef ? ` (${it.q.reference})` : ''}`;

export function whatsappQuestions(title: string, items: readonly SheetItem[]): string {
  return [`*${clean(title)}*`, ...items.map(itemText)].join('\n\n');
}

export function whatsappAnswers(title: string, items: readonly SheetItem[]): string {
  return [`*${clean(title)} – answers*`, ...items.map((it) => answerText(it))].join('\n');
}

// ---------- homework for a week (spec 5.9) ----------

export interface HomeworkDay {
  day: number;
  items: SheetItem[];
}

/** Splits the items over seven days, in order. */
export function homeworkDays(items: readonly SheetItem[], perDay: number): HomeworkDay[] {
  const days: HomeworkDay[] = [];
  for (let d = 0; d < 7; d++) {
    const slice = items.slice(d * perDay, d * perDay + perDay);
    if (slice.length) days.push({ day: d + 1, items: slice });
  }
  return days;
}

export function homeworkText(title: string, days: readonly HomeworkDay[], dayName: (d: number) => string, readLabel: string): string {
  const out = [`*${clean(title)}*`];
  for (const d of days) {
    out.push(`*${dayName(d.day)}*`);
    for (const it of d.items) out.push(`${readLabel}: ${it.q.reference}\n${itemText(it)}`);
  }
  return out.join('\n\n');
}

export function homeworkAnswers(title: string, days: readonly HomeworkDay[], dayName: (d: number) => string): string {
  const out = [`*${clean(title)} – answers*`];
  for (const d of days) out.push(`*${dayName(d.day)}*\n${d.items.map((it) => answerText(it, false)).join('\n')}`);
  return out.join('\n\n');
}
