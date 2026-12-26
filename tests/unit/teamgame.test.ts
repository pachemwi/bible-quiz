// Team game rules (spec sections 5.1, 9 and acceptance tests 3 and 4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { QuestionBank, Question } from '../../src/bank/types.ts';
import { prepare } from '../../src/engine/prepare.ts';
import { seededRng } from '../../src/engine/random.ts';
import {
  newCore, startTurn, markRight, markWrong, endTurn, undoLast, addPoints, setScore, nextClue,
  rapidTick, rapidDone, standings, pointsFor,
} from '../../src/engine/teamgame.ts';

const Q = (JSON.parse(readFileSync('public/data/bank-v1.json', 'utf8')) as QuestionBank).questions;
const of = (type: string, level?: number) => Q.find((q) => q.type === type && (!level || q.level === level))!;
const prep = (q: Question) => prepare(q, Q, seededRng(1));
const three = () => newCore(['Lions', 'Eagles', 'Doves'], 'level');

test('points by level are 10, 20 and 30; one-point mode gives 1 (spec 9.1)', () => {
  assert.equal(pointsFor(of('mc', 1), 'level'), 10);
  assert.equal(pointsFor(of('mc', 2), 'level'), 20);
  assert.equal(pointsFor(of('mc', 3), 'level'), 30);
  assert.equal(pointsFor(of('mc', 3), 'one'), 1);
});

test('Who am I? gives 30, 20, 10 after one, two, three clues; a round sets its own points (spec 9.2)', () => {
  const q = of('whoami');
  assert.deepEqual([1, 2, 3, 4].map((c) => pointsFor(q, 'level', c)), [30, 20, 10, 10]);
  assert.equal(pointsFor(q, 'level', 1, 2), 2);
});

test('Right gives the points to the team in turn and shows the answer', () => {
  let g = startTurn(three(), prep(of('mc', 2)));
  g = markRight(g);
  assert.deepEqual(g.teams.map((t) => t.score), [20, 0, 0]);
  assert.equal(g.turn!.revealed, true);
  assert.equal(g.turn!.winner, 0);
});

test('Wrong passes to the next team; the answer appears after the last team has tried (acceptance test 3)', () => {
  let g = startTurn(three(), prep(of('mc', 1)));
  g = markWrong(g);
  assert.equal(g.turn!.current, 1);
  assert.equal(g.turn!.revealed, false);
  g = markWrong(g);
  assert.equal(g.turn!.current, 2);
  assert.equal(g.turn!.revealed, false);
  g = markWrong(g);
  assert.equal(g.turn!.revealed, true);
  assert.deepEqual(g.teams.map((t) => t.score), [0, 0, 0]);
});

test('a passed question answered right gives the points to the team that answered', () => {
  let g = startTurn(three(), prep(of('mc', 1)));
  g = markRight(markWrong(g));
  assert.deepEqual(g.teams.map((t) => t.score), [0, 10, 0]);
});

test('the turn moves to the next team for each new question, even after passing', () => {
  let g = three();
  g = endTurn(markRight(markWrong(startTurn(g, prep(of('mc', 1))))));
  assert.equal(g.nextStarter, 1);
  g = startTurn(g, prep(of('tf')));
  assert.equal(g.turn!.current, 1);
  g = endTurn(markWrong(markWrong(markWrong(g))));
  assert.equal(g.nextStarter, 2);
  g = endTurn(startTurn(g, prep(of('tf'))));
  assert.equal(g.nextStarter, 0);
});

test('Undo returns the score to its earlier value (acceptance test 4)', () => {
  let g = markRight(startTurn(three(), prep(of('mc', 3))));
  assert.equal(g.teams[0].score, 30);
  g = addPoints(g, 2, 5);
  g = undoLast(g);
  assert.deepEqual(g.teams.map((t) => t.score), [30, 0, 0]);
  g = undoLast(g);
  assert.deepEqual(g.teams.map((t) => t.score), [0, 0, 0]);
  assert.equal(undoLast(g), g, 'undo with nothing to undo changes nothing');
});

test('the teacher can change a score by hand, and undo that too', () => {
  let g = setScore(three(), 1, 45);
  assert.equal(g.teams[1].score, 45);
  g = undoLast(g);
  assert.equal(g.teams[1].score, 0);
});

test('Who am I? scores fewer points as more clues are shown', () => {
  let g = startTurn(three(), prep(of('whoami')));
  g = markRight(nextClue(g));
  assert.equal(g.teams[0].score, 20);
});

test('Rapid fire: every team gets a turn, 5 points per name by default (spec 9.3)', () => {
  const q = of('rapid');
  const items = q.answer.split(';');
  let g = startTurn(newCore(['A', 'B'], 'level'), prep(q));
  assert.deepEqual(g.turn!.rapid!.order, [0, 1]);
  g = rapidTick(rapidTick(rapidTick(g, items[0]), items[1]), items[1]); // untick the second
  g = rapidDone(g);
  assert.equal(g.teams[0].score, 5);
  assert.equal(g.turn!.current, 1);
  assert.equal(g.turn!.revealed, false);
  g = rapidDone(rapidTick(rapidTick(g, items[0]), items[2]));
  assert.equal(g.teams[1].score, 10);
  assert.equal(g.turn!.revealed, true);
});

test('Rapid fire in a competition round uses the round points per name', () => {
  const q = of('rapid');
  let g = startTurn(newCore(['A', 'B'], 'level'), prep(q), 1);
  g = rapidDone(rapidTick(rapidTick(g, q.answer.split(';')[0]), q.answer.split(';')[1]));
  assert.equal(g.teams[0].score, 2);
});

test('a tie is shown as a tie (spec 9.5)', () => {
  const s = standings([{ name: 'A', score: 30 }, { name: 'B', score: 50 }, { name: 'C', score: 50 }]);
  assert.equal(s.tie, true);
  assert.deepEqual(s.winners.sort(), [1, 2]);
  const w = standings([{ name: 'A', score: 60 }, { name: 'B', score: 50 }]);
  assert.equal(w.tie, false);
  assert.deepEqual(w.winners, [0]);
});
