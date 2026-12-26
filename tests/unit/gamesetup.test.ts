// Competition rounds, Points board and wheel setup (spec 5.2–5.4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { QuestionBank } from '../../src/bank/types.ts';
import { seededRng } from '../../src/engine/random.ts';
import { DEFAULT_ROUNDS, buildRounds, suggestBoardTopics, buildBoard, wheelSegments, questionForSegment } from '../../src/engine/gamesetup.ts';

const Q = (JSON.parse(readFileSync('public/data/bank-v1.json', 'utf8')) as QuestionBank).questions;

test('the six ready rounds match the spec table', () => {
  assert.deepEqual(DEFAULT_ROUNDS.map((r) => [r.type, r.count, r.points]), [
    ['dyk', 5, 1], ['mc', 10, 1], ['whoami', 5, 2], ['fill', 5, 2], ['rapid', 2, 1], ['find', 3, 3],
  ]);
});

test('each round gets questions of its type, with no repeats across rounds', () => {
  const rounds = buildRounds(Q, DEFAULT_ROUNDS, seededRng(1));
  rounds.forEach((qs, i) => {
    assert.equal(qs.length, DEFAULT_ROUNDS[i].count);
    assert.ok(qs.every((q) => q.type === DEFAULT_ROUNDS[i].type));
  });
  const ids = rounds.flat().map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('a round gets fewer questions when the choices have fewer', () => {
  const few = Q.filter((q) => q.type === 'mc').slice(0, 3);
  const [mc] = buildRounds(few, [{ name: 'MC', type: 'mc', count: 10, points: 1 }]);
  assert.equal(mc.length, 3);
});

test('board topics each have easy, medium and hard questions', () => {
  const topics = suggestBoardTopics(Q);
  assert.equal(topics.length, 5);
  for (const t of topics) for (const l of [1, 2, 3]) assert.ok(Q.some((q) => q.level === l && q.topics.includes(t)), `${t} level ${l}`);
});

test('the board has 15 squares: harder questions carry higher values, no question twice', () => {
  const topics = suggestBoardTopics(Q);
  const cells = buildBoard(Q, topics, seededRng(2));
  assert.equal(cells.length, 15);
  const byId = new Map(Q.map((q) => [q.id, q]));
  for (const c of cells) {
    const q = byId.get(c.qid!)!;
    assert.ok(q, 'empty square');
    assert.equal(c.value, [100, 200, 300][q.level - 1]);
    assert.ok(q.topics.includes(c.topic));
  }
  assert.equal(new Set(cells.map((c) => c.qid)).size, 15);
});

test('a square with no question is left empty', () => {
  const onlyEasy = Q.filter((q) => q.level === 1);
  const cells = buildBoard(onlyEasy, suggestBoardTopics(onlyEasy));
  assert.ok(cells.filter((c) => c.value === 300).every((c) => !c.qid));
});

test('the wheel shows only types that still have questions', () => {
  const pool = Q.filter((q) => q.type === 'tf' || q.type === 'num').slice(0, 40);
  const tfIds = pool.filter((q) => q.type === 'tf').map((q) => q.id);
  assert.deepEqual(wheelSegments(pool, [], 'type').sort(), ['num', 'tf']);
  assert.deepEqual(wheelSegments(pool, tfIds, 'type'), ['num']);
  const q = questionForSegment(pool, [], 'type', 'num');
  assert.equal(q!.type, 'num');
  assert.ok(wheelSegments(Q, [], 'topic').length >= 10);
});
