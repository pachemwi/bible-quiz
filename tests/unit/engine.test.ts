// Engine rules from spec section 4, checked against every question in the real bank.
// Run: npm run test:unit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepare, mark, whoamiChoices, matchPairs, splitList } from '../../src/engine/prepare.ts';
import { seededRng } from '../../src/engine/random.ts';
import type { QuestionBank } from '../../src/bank/types.ts';

const bank = JSON.parse(readFileSync('public/data/bank-v1.json', 'utf8')) as QuestionBank;
const Q = bank.questions;
const byType = (t: string) => Q.filter((q) => q.type === t);
const RUNS = 50;

test('choice questions: 4 different choices that include the answer', () => {
  const rng = seededRng(1);
  for (const q of Q.filter((q) => !['tf', 'whoami', 'order', 'match', 'short', 'rapid'].includes(q.type))) {
    const p = prepare(q, Q, rng);
    assert.equal(p.kind, 'choice');
    if (p.kind !== 'choice') continue;
    assert.equal(p.choices.length, 4, q.id);
    assert.equal(new Set(p.choices).size, 4, q.id);
    assert.ok(p.choices.includes(q.answer), q.id);
  }
});

test('choices are shuffled: the answer is not always in the same place', () => {
  const rng = seededRng(2);
  const positions = new Set<number>();
  const q = byType('mc')[0];
  for (let i = 0; i < 40; i++) {
    const p = prepare(q, Q, rng);
    if (p.kind === 'choice') positions.add(p.choices.indexOf(q.answer));
  }
  assert.equal(positions.size, 4);
});

test('True or false: always True then False', () => {
  for (const q of byType('tf')) {
    const p = prepare(q, Q, seededRng(3));
    assert.deepEqual(p.kind === 'choice' && p.choices, ['True', 'False']);
  }
});

test('Bible numbers: always in ascending order, never shuffled', () => {
  for (const q of byType('num')) {
    for (let i = 0; i < 5; i++) {
      const p = prepare(q, Q, seededRng(i));
      assert.ok(p.kind === 'choice');
      assert.deepEqual(p.choices, q.choice_order, q.id);
    }
  }
});

test('Put in order: never shown already solved, always the same items', () => {
  const rng = seededRng(4);
  for (const q of byType('order')) {
    for (let i = 0; i < RUNS; i++) {
      const p = prepare(q, Q, rng);
      assert.ok(p.kind === 'order');
      assert.notDeepEqual(p.items, p.correct, `${q.id} shown solved`);
      assert.deepEqual([...p.items].sort(), [...p.correct].sort(), q.id);
    }
  }
});

test('Match the pairs: no item ever sits beside its own partner', () => {
  const rng = seededRng(5);
  for (const q of byType('match')) {
    const partner = new Map(matchPairs(q.answer));
    for (let i = 0; i < RUNS; i++) {
      const p = prepare(q, Q, rng);
      assert.ok(p.kind === 'match');
      p.left.forEach((l, j) => assert.notEqual(partner.get(l), p.right[j], `${q.id} row ${j} solved`));
      assert.deepEqual([...p.right].sort(), [...partner.values()].sort(), q.id);
    }
  }
});

test('Who am I?: 4 choices, same gender, never two sharing a first name', () => {
  const rng = seededRng(6);
  const genderOf = new Map(byType('whoami').map((q) => [q.answer, q.gender]));
  for (const q of byType('whoami')) {
    for (let i = 0; i < RUNS; i++) {
      const choices = whoamiChoices(q, Q, rng);
      assert.equal(choices.length, 4, q.id);
      assert.ok(choices.includes(q.answer), q.id);
      for (const c of choices) assert.equal(genderOf.get(c), q.gender, `${q.id}: ${c} is a different gender`);
      const firsts = choices.map((c) => c.split(' ')[0]);
      assert.equal(new Set(firsts).size, 4, `${q.id}: ${choices.join(', ')}`);
    }
  }
});

test('Who am I?: clues come in the stored order (hard to easy)', () => {
  const q = byType('whoami')[0];
  const p = prepare(q, Q, seededRng(7));
  assert.ok(p.kind === 'whoami');
  assert.deepEqual(p.clues, splitList(q.question));
});

test('marking: right and wrong choices', () => {
  const q = byType('mc')[0];
  const p = prepare(q, Q, seededRng(8));
  assert.equal(mark(p, { kind: 'choice', choice: q.answer }).correct, true);
  assert.equal(mark(p, { kind: 'choice', choice: q.wrong[0] }).correct, false);
});

test('marking: order must match exactly', () => {
  const q = byType('order')[0];
  const p = prepare(q, Q, seededRng(9));
  assert.ok(p.kind === 'order');
  assert.equal(mark(p, { kind: 'order', order: p.correct }).correct, true);
  assert.equal(mark(p, { kind: 'order', order: p.items }).correct, false);
});

test('marking: match counts how many pairs are right', () => {
  const q = byType('match')[0];
  const p = prepare(q, Q, seededRng(10));
  assert.ok(p.kind === 'match');
  const all = Object.fromEntries(p.pairs);
  assert.deepEqual(mark(p, { kind: 'match', pairs: all }), { correct: true, partsRight: p.pairs.length, partsTotal: p.pairs.length });
  const [[l1, r1], [l2, r2]] = p.pairs;
  const swapped = { ...all, [l1]: r2, [l2]: r1 };
  const m = mark(p, { kind: 'match', pairs: swapped });
  assert.equal(m.correct, false);
  assert.equal(m.partsRight, p.pairs.length - 2);
});

test('marking: short answer uses the learner’s own mark', () => {
  const p = prepare(byType('short')[0], Q, seededRng(11));
  assert.equal(mark(p, { kind: 'self', right: true }).correct, true);
  assert.equal(mark(p, { kind: 'self', right: false }).correct, false);
});

test('marking: rapid fire counts only names on the list', () => {
  const q = byType('rapid')[0];
  const p = prepare(q, Q, seededRng(12));
  assert.ok(p.kind === 'rapid');
  const m = mark(p, { kind: 'rapid', ticked: [p.items[0], p.items[1], 'Not a real name'] });
  assert.equal(m.partsRight, 2);
});
