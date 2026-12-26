// Take-home outputs (spec 5.9–5.12, acceptance test 8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { QuestionBank } from '../../src/bank/types.ts';
import { seededRng } from '../../src/engine/random.ts';
import { pick, DEFAULT_FILTERS } from '../../src/engine/filter.ts';
import { splitList, matchPairs } from '../../src/engine/prepare.ts';
import {
  layout, layoutAll, whatsappQuestions, whatsappAnswers, homeworkDays, homeworkText, homeworkAnswers, type SheetItem,
} from '../../src/engine/takehome.ts';

const Q = (JSON.parse(readFileSync('public/data/bank-v1.json', 'utf8')) as QuestionBank).questions;
const letterOf = (it: SheetItem, text: string) => it.choices!.find((c) => c.text === text)!.letter;

/** The answer key entry names the right letters for this layout. */
function keyAgrees(it: SheetItem): boolean {
  const q = it.q;
  if (q.type === 'tf') return it.answer === q.answer && !it.choices;
  if (q.type === 'order') return it.answer.startsWith(splitList(q.answer).map((x) => letterOf(it, x)).join(', '));
  if (q.type === 'match') return matchPairs(q.answer).every(([l, r]) => it.answer.includes(`${l} – ${letterOf(it, r)}`));
  if (q.type === 'rapid' || q.type === 'short') return !it.choices;
  return it.answer === `${letterOf(it, q.answer)}. ${q.answer}`;
}

test('every question in the bank gets an answer key that matches its letters', () => {
  const rng = seededRng(7);
  for (const q of Q) {
    const it = layout(q, 1, Q, rng);
    assert.ok(keyAgrees(it), `${q.id} (${q.type}): ${it.answer}`);
  }
});

test('acceptance test 8: three quizzes of 20 questions; the WhatsApp and printed letters agree with the key', () => {
  for (const seed of [1, 2, 3]) {
    const rng = seededRng(seed);
    const qs = pick(Q, { ...DEFAULT_FILTERS, count: 20 }, 'whatsapp', rng);
    assert.equal(qs.length, 20);
    const items = layoutAll(qs, Q, rng);
    const text = whatsappQuestions('Quiz', items);
    const answers = whatsappAnswers('Quiz', items);
    for (const it of items) {
      assert.ok(keyAgrees(it), `${it.q.id}: ${it.answer}`);
      // The text shows the same letters as the layout, and the answers text the same key.
      for (const c of it.choices ?? []) assert.ok(text.includes(`${c.letter}. ${c.text.replace(/[*_~]/g, '')}`), `${it.q.id} choice ${c.letter}`);
      assert.ok(answers.includes(`*${it.n}.* ${it.answer.replace(/[*_~]/g, '')} (${it.q.reference})`), `${it.q.id} key line`);
    }
  }
});

test('Picture quiz is left out of WhatsApp and printed quizzes; homework also leaves out Find the Scripture (spec 5.12)', () => {
  const all = { ...DEFAULT_FILTERS, count: 9999 };
  assert.ok(!pick(Q, all, 'whatsapp').some((q) => q.type === 'pic'));
  assert.ok(!pick(Q, all, 'print').some((q) => q.type === 'pic'));
  assert.ok(!pick(Q, all, 'homework').some((q) => q.type === 'pic' || q.type === 'find'));
});

test('order and match are never shown solved on paper', () => {
  const rng = seededRng(3);
  for (const q of Q.filter((x) => x.type === 'order')) {
    const it = layout(q, 1, Q, rng);
    assert.notDeepEqual(it.choices!.map((c) => c.text), splitList(q.answer), q.id);
  }
  for (const q of Q.filter((x) => x.type === 'match')) {
    const it = layout(q, 1, Q, rng);
    const pairs = new Map(matchPairs(q.answer));
    assert.ok(it.left!.every((l, i) => pairs.get(l) !== it.choices![i].text), q.id);
  }
});

test('homework: seven days, a passage to read before each question, answers separate', () => {
  const rng = seededRng(5);
  const qs = pick(Q, { ...DEFAULT_FILTERS, count: 14 }, 'homework', rng);
  const days = homeworkDays(layoutAll(qs, Q, rng), 2);
  assert.equal(days.length, 7);
  assert.ok(days.every((d) => d.items.length === 2));
  const name = (n: number) => `Day ${n}`;
  const text = homeworkText('Homework', days, name, 'Read');
  const answers = homeworkAnswers('Homework', days, name);
  for (const d of days) {
    assert.ok(text.includes(`*Day ${d.day}*`));
    for (const it of d.items) {
      assert.ok(text.includes(`Read: ${it.q.reference}\n*${it.n}.*`), `${it.q.id}: passage not before question`);
      assert.ok(it.q.type === 'tf' || !text.includes(it.answer) || it.choices?.some((c) => it.answer.includes(c.text)), `${it.q.id}: answer leaked`);
      assert.ok(answers.includes(`*${it.n}.* ${it.answer.replace(/[*_~]/g, '')}`), `${it.q.id}: answer missing`);
    }
  }
});

test('questions text never contains the answer key', () => {
  const rng = seededRng(11);
  const items = layoutAll(pick(Q, { ...DEFAULT_FILTERS, count: 30 }, 'whatsapp', rng), Q, rng);
  const text = whatsappQuestions('Quiz', items);
  assert.ok(!text.includes('answers'), 'answers heading in questions');
  for (const it of items.filter((x) => x.q.type === 'short')) assert.ok(!text.includes(it.answer), it.q.id);
});
