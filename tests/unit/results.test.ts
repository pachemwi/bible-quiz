// Results and Topics to revise (spec section 10, acceptance test 9).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { QuestionBank, Question } from '../../src/bank/types.ts';
import { prepare } from '../../src/engine/prepare.ts';
import { seededRng } from '../../src/engine/random.ts';
import { newCore, startTurn, markRight, markWrong, revealAnswer, endTurn } from '../../src/engine/teamgame.ts';
import {
  topicScoresOf, addOutcome, resultNames, resultsFor, topicsToRevise, weakestTopic, sameName,
} from '../../src/engine/results.ts';

const Q = (JSON.parse(readFileSync('public/data/bank-v1.json', 'utf8')) as QuestionBank).questions;
const of = (type: string) => Q.find((q) => q.type === type)!;
const prep = (q: Question) => prepare(q, Q, seededRng(1));

test('topic scores count right out of asked for every topic of each question', () => {
  const s = topicScoresOf([
    { id: 'a', topics: ['mi', 'je'], right: true },
    { id: 'b', topics: ['mi'], right: false },
    { id: 'c', topics: ['cr'], right: false },
  ]);
  assert.deepEqual(s, { mi: { right: 1, asked: 2 }, je: { right: 1, asked: 1 }, cr: { right: 0, asked: 1 } });
});

test('a question judged twice counts once, with the last answer', () => {
  let list = addOutcome(undefined, { id: 'a', topics: ['mi'], right: false });
  list = addOutcome(list, { id: 'a', topics: ['mi'], right: true });
  assert.equal(list.length, 1);
  assert.equal(list[0].right, true);
});

test('Topics to revise adds up all results and puts the lowest share right first (spec 10.3)', () => {
  const rows = topicsToRevise([
    { id: '1', played_at: 1, topic_scores: { mi: { right: 3, asked: 4 }, cr: { right: 1, asked: 2 } } },
    { id: '2', played_at: 2, topic_scores: { mi: { right: 0, asked: 2 }, pa: { right: 2, asked: 2 } } },
    { id: '3', played_at: 3, topic_scores: { ch: { right: 2, asked: 4 } } },
    { id: '4', played_at: 4 }, // a result without topics
  ]);
  // mi 3/6 = 50% and ch 2/4 = 50% and cr 1/2 = 50%: more asked first; pa 100% last.
  assert.deepEqual(rows.map((r) => `${r.topic} ${r.right}/${r.asked}`), ['mi 3/6', 'ch 2/4', 'cr 1/2', 'pa 2/2']);
  assert.equal(weakestTopic(rows), 'mi');
});

test('no weakest topic when everything was right', () => {
  const rows = topicsToRevise([{ id: '1', played_at: 1, topic_scores: { mi: { right: 2, asked: 2 } } }]);
  assert.equal(weakestTopic(rows), undefined);
  assert.equal(weakestTopic([]), undefined);
});

test('names match without caring about capitals or spaces; newest spelling is shown (spec 10.5)', () => {
  const results = [
    { id: '1', played_at: 1, player_name: 'chanda' },
    { id: '2', played_at: 5, player_name: ' Chanda ' },
    { id: '3', played_at: 3, player_name: 'Mwila' },
    { id: '4', played_at: 4 },
  ];
  assert.ok(sameName('CHANDA', ' chanda'));
  assert.deepEqual(resultNames(results), ['Chanda', 'Mwila']);
  assert.deepEqual(resultsFor(results, 'Chanda').map((r) => r.id), ['2', '1']);
  assert.deepEqual(resultsFor(results).map((r) => r.id), ['2', '4', '3', '1']);
});

test('team games record right, wrong and not-judged questions for Topics to revise', () => {
  const [a, b, c] = [of('mc'), of('tf'), of('who')];
  let core = newCore(['Lions', 'Eagles'], 'level');
  core = endTurn(markRight(startTurn(core, prep(a)))); // right
  core = endTurn(markWrong(markWrong(startTurn(core, prep(b))))); // both teams wrong
  core = endTurn(revealAnswer(startTurn(core, prep(c)))); // answer just shown: not counted
  assert.deepEqual(core.outcomes?.map((o) => [o.id, o.right]), [[a.id, true], [b.id, false]]);
  // Wrong then right by the second team counts as right.
  const d = of('where');
  core = endTurn(markRight(markWrong(startTurn(core, prep(d)))));
  assert.equal(core.outcomes?.find((o) => o.id === d.id)?.right, true);
});

test('Rapid fire lists are not counted as right or wrong', () => {
  let core = newCore(['Lions', 'Eagles'], 'level');
  core = endTurn(revealAnswer(startTurn(core, prep(of('rapid')))));
  assert.equal(core.outcomes, undefined);
});
