// The teacher's own questions: building them from the form, checking them with
// the save rules in spec section 7, and reading pasted lines (spec section 7.7).
import type { Question, QuestionType, TopicCode, Level, MinAge } from './types.ts';
import { parseReference, testamentOf } from '../bible/books.ts';

export const OWN_TYPES: QuestionType[] = [
  'mc', 'who', 'dyk', 'tf', 'whoami', 'fill', 'where', 'order', 'match', 'rapid', 'riddle', 'find', 'book', 'short', 'odd', 'num',
];
const THREE_WRONG: QuestionType[] = ['mc', 'who', 'dyk', 'fill', 'where', 'riddle', 'find', 'book', 'odd', 'num'];
const LISTS: QuestionType[] = ['order', 'rapid'];

export interface Draft {
  type: QuestionType;
  question: string;
  answer: string;
  wrong: string[];
  clues: string[];
  items: string[];
  pairs: [string, string][];
  gender: '' | 'm' | 'f';
  reference: string;
  explanation: string;
  level: Level;
  topics: TopicCode[];
}

export const emptyDraft = (type: QuestionType = 'mc', level: Level = 1, topics: TopicCode[] = []): Draft => ({
  type,
  question: '',
  answer: '',
  wrong: ['', '', ''],
  clues: ['', '', ''],
  items: ['', '', ''],
  pairs: [['', ''], ['', ''], ['', '']],
  gender: '',
  reference: '',
  explanation: '',
  level,
  topics,
});

// Youngest suggested age from level and type (spec section 8).
export function ageFor(level: Level, type: QuestionType): MinAge {
  if (level === 2) return 10;
  if (level === 3) return 13;
  return ['mc', 'tf', 'pic', 'riddle', 'odd', 'where', 'num'].includes(type) ? 4 : 7;
}

export type FieldError =
  | 'errQuestion' | 'errAnswer' | 'errWrong' | 'errDistinct' | 'errTf' | 'errItems' | 'errPairs'
  | 'errFillGap' | 'errNum' | 'errRef' | 'errClues' | 'errGender' | 'errTopic';
export type Errors = Partial<Record<'question' | 'answer' | 'wrong' | 'items' | 'pairs' | 'clues' | 'gender' | 'reference' | 'topics', FieldError>>;

const clean = (s: string) => s.trim().replace(/\s+/g, ' ');
const norm = (s: string) => clean(s).toLowerCase();
const isNumber = (s: string) => /^\d{1,3}(,\d{3})*$|^\d+$/.test(s);
const numValue = (s: string) => Number(s.replace(/,/g, ''));

/** Checks a draft and, if it passes, builds the question to store. */
export function buildQuestion(d: Draft, id: string): { question?: Question; errors: Errors } {
  const errors: Errors = {};
  const type = d.type;
  const reference = clean(d.reference);
  let question = clean(d.question);
  let answer = clean(d.answer);
  let wrong: string[] = [];
  let gender: 'm' | 'f' | undefined;
  let choice_order: string[] | undefined;

  if (type === 'whoami') {
    const clues = d.clues.map(clean).filter(Boolean);
    if (clues.length < 2) errors.clues = 'errClues';
    question = clues.join(';');
    if (!d.gender) errors.gender = 'errGender';
    gender = d.gender || undefined;
  } else if (!question) {
    errors.question = 'errQuestion';
  }

  if (LISTS.includes(type)) {
    const items = d.items.map(clean).filter(Boolean);
    if (new Set(items.map(norm)).size < 2 || new Set(items.map(norm)).size !== items.length) errors.items = 'errItems';
    answer = items.join(';');
  } else if (type === 'match') {
    const pairs = d.pairs.map(([l, r]) => [clean(l), clean(r)] as const).filter(([l, r]) => l || r);
    const complete = pairs.filter(([l, r]) => l && r);
    const lefts = new Set(complete.map(([l]) => norm(l)));
    const rights = new Set(complete.map(([, r]) => norm(r)));
    if (complete.length !== pairs.length || complete.length < 2 || lefts.size !== complete.length || rights.size !== complete.length) errors.pairs = 'errPairs';
    answer = complete.map(([l, r]) => `${l}=${r}`).join(';');
  } else if (type === 'tf') {
    const a = norm(answer);
    if (a !== 'true' && a !== 'false') errors.answer = 'errTf';
    answer = a === 'true' ? 'True' : 'False';
  } else if (!answer) {
    errors.answer = 'errAnswer';
  }

  if (THREE_WRONG.includes(type)) {
    wrong = d.wrong.map(clean);
    if (wrong.filter(Boolean).length !== 3) errors.wrong = 'errWrong';
    else if (answer && new Set([answer, ...wrong].map(norm)).size !== 4) errors.wrong = 'errDistinct';
    if (type === 'num' && !errors.wrong && answer) {
      const all = [answer, ...wrong];
      if (!all.every(isNumber)) errors.wrong = 'errNum';
      else if (new Set(all.map(numValue)).size !== 4) errors.wrong = 'errDistinct';
      else choice_order = [...all].sort((a, b) => numValue(a) - numValue(b));
    }
  }
  if (type === 'fill' && question && !question.includes('____')) errors.question = 'errFillGap';

  let ref = null;
  if (reference) {
    ref = parseReference(reference);
    if (!ref) errors.reference = 'errRef';
  }
  if (!d.topics.length) errors.topics = 'errTopic';

  if (Object.keys(errors).length) return { errors };

  const q: Question = {
    id,
    type,
    question,
    answer,
    wrong,
    reference: ref ? reference : '',
    explanation: clean(d.explanation),
    level: d.level,
    min_age: ageFor(d.level, type),
    topics: [...d.topics],
    source: 'own',
    ...(ref ? { book: ref.book.name, testament: testamentOf(ref.book), section: ref.book.section } : {}),
    ...(gender ? { gender } : {}),
    ...(choice_order ? { choice_order } : {}),
    ...(type === 'fill' || /["“”]/.test(question) ? { translation: 'NKJV' } : {}),
  };
  return { question: q, errors };
}

/** Turns a stored question back into a form draft, for editing. */
export function draftFrom(q: Question): Draft {
  const d = emptyDraft(q.type, q.level, q.topics);
  d.question = q.type === 'whoami' ? '' : q.question;
  d.answer = q.answer;
  d.reference = q.reference;
  d.explanation = q.explanation;
  d.gender = q.gender ?? '';
  if (q.wrong.length) d.wrong = [...q.wrong, '', '', ''].slice(0, 3);
  if (q.type === 'whoami') d.clues = q.question.split(';');
  if (LISTS.includes(q.type)) d.items = q.answer.split(';');
  if (q.type === 'match') d.pairs = q.answer.split(';').map((p) => p.split('=') as [string, string]);
  return d;
}

/**
 * Reads pasted text, one question per line (spec section 7.7):
 *   question | answer | wrong | wrong | wrong | reference   (Multiple choice)
 *   statement | True | reference                           (True or false)
 *   Short answer | question | answer | reference            (Short answer)
 * Every line is checked like a saved question. Lines that cannot be read are returned
 * so they can stay in the box.
 */
export function parsePaste(
  text: string,
  defaults: { level: Level; topics: TopicCode[] },
  makeId: () => string,
): { questions: Question[]; failed: string[] } {
  const questions: Question[] = [];
  const failed: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const p = line.split('|').map((s) => s.trim());
    const d = emptyDraft('mc', defaults.level, defaults.topics);
    if (p.length === 4 && norm(p[0]) === 'short answer') {
      Object.assign(d, { type: 'short', question: p[1], answer: p[2], reference: p[3] });
    } else if (p.length === 3 && /^(true|false)$/i.test(p[1])) {
      Object.assign(d, { type: 'tf', question: p[0], answer: p[1], reference: p[2] });
    } else if (p.length === 6) {
      Object.assign(d, { type: 'mc', question: p[0], answer: p[1], wrong: [p[2], p[3], p[4]], reference: p[5] });
    } else {
      failed.push(raw);
      continue;
    }
    // The paste formats include a reference, so it must be readable.
    if (!d.reference) {
      failed.push(raw);
      continue;
    }
    const { question } = buildQuestion(d, makeId());
    if (question) questions.push(question);
    else failed.push(raw);
  }
  return { questions, failed };
}
