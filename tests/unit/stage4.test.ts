// Filters, own-question checks and paste reading (spec sections 6, 7 and 8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matching, pick, ageMatches, bankList, countForMode, DEFAULT_FILTERS, DEFAULT_BANK_FILTERS, type MarkLike } from '../../src/engine/filter.ts';
import { buildQuestion, emptyDraft, draftFrom, parsePaste, OWN_TYPES, type Draft } from '../../src/bank/own.ts';
import type { QuestionBank } from '../../src/bank/types.ts';
import { seededRng } from '../../src/engine/random.ts';

const Q = (JSON.parse(readFileSync('public/data/bank-v1.json', 'utf8')) as QuestionBank).questions;
const none = new Map<string, MarkLike>();
let n = 0;
const id = () => `OWN-${++n}`;

test('age groups follow the spec section 8 table', () => {
  const t = (age: Parameters<typeof ageMatches>[0]) => [4, 7, 10, 13].filter((a) => ageMatches(age, a));
  assert.deepEqual(t('4-6'), [4]);
  assert.deepEqual(t('7-9'), [4, 7]);
  assert.deepEqual(t('10-12'), [7, 10]);
  assert.deepEqual(t('teen'), [7, 10, 13]);
  assert.deepEqual(t('adult'), [10, 13]);
  assert.deepEqual(t('any'), [4, 7, 10, 13]);
});

test('filters combine: type, topic, level, testament, section', () => {
  const r = matching(Q, none, [], { ...DEFAULT_FILTERS, type: 'mc', topic: 'mi', level: 1, testament: 'NT', section: 'gospels' });
  assert.ok(r.length > 0);
  for (const q of r) assert.ok(q.type === 'mc' && q.topics.includes('mi') && q.level === 1 && q.testament === 'NT' && q.section === 'gospels', q.id);
  assert.equal(matching(Q, none, [], DEFAULT_FILTERS).length, 504);
});

test('hidden questions are never offered; favourites, wrong and already-asked work', () => {
  const marks = new Map<string, MarkLike>([
    ['QB0001', { hidden: true, favourite: true }],
    ['QB0002', { favourite: true }],
    ['QB0003', { wrong: true }],
    ['QB0004', { askedAt: 1 }],
  ]);
  assert.equal(matching(Q, marks, [], DEFAULT_FILTERS).length, 503);
  assert.deepEqual(matching(Q, marks, [], { ...DEFAULT_FILTERS, source: 'favourites' }).map((q) => q.id), ['QB0002']);
  assert.deepEqual(matching(Q, marks, [], { ...DEFAULT_FILTERS, source: 'wrong' }).map((q) => q.id), ['QB0003']);
  const fresh = matching(Q, marks, [], { ...DEFAULT_FILTERS, skipAsked: true });
  assert.ok(!fresh.some((q) => q.id === 'QB0004'));
  assert.equal(fresh.length, 502);
});

test('a saved quiz keeps its order and ignores the other filters', () => {
  const quiz = { id: 'Z', name: 'Z', question_ids: ['QB0300', 'QB0010', 'QB0346', 'QB0005'] };
  const f = { ...DEFAULT_FILTERS, source: 'quiz' as const, quizId: 'Z', type: 'tf' as const, count: 2 };
  const list = matching(Q, none, [quiz], f);
  assert.deepEqual(list.map((q) => q.id), quiz.question_ids);
  // Practice leaves out rapid fire (QB0346) but keeps the order of the rest.
  assert.deepEqual(pick(list, f, 'practice').map((q) => q.id), ['QB0300', 'QB0010', 'QB0005']);
});

test('pick gives the chosen number, in random order, within the mode rules', () => {
  const list = matching(Q, none, [], DEFAULT_FILTERS);
  const a = pick(list, { ...DEFAULT_FILTERS, count: 20 }, 'speed', seededRng(1));
  assert.equal(a.length, 20);
  assert.ok(!a.some((q) => ['order', 'match', 'whoami', 'rapid', 'short'].includes(q.type)));
  assert.equal(countForMode(list, 'practice'), 504 - 13);
});

test('bank search looks in question, answer, reference and explanation', () => {
  const f = (search: string) => bankList(Q, none, { ...DEFAULT_BANK_FILTERS, search }).map((q) => q.id);
  assert.ok(f('first day').includes('QB0001'));
  assert.ok(f('dust ground').includes('QB0002'));
  assert.ok(f('genesis 1:3').includes('QB0001'));
  assert.ok(f('fourth day').includes('QB0001')); // explanation
  assert.equal(f('zzzz-no-such-text').length, 0);
});

test('bank shows hidden questions only when asked, and own questions on their own', () => {
  const marks = new Map<string, MarkLike>([['QB0001', { hidden: true }]]);
  const own = { ...Q[0], id: 'OWN-X', source: 'own' };
  assert.ok(!bankList(Q, marks, DEFAULT_BANK_FILTERS).some((q) => q.id === 'QB0001'));
  assert.deepEqual(bankList(Q, marks, { ...DEFAULT_BANK_FILTERS, show: 'hidden' }).map((q) => q.id), ['QB0001']);
  assert.deepEqual(bankList([...Q, own], marks, { ...DEFAULT_BANK_FILTERS, show: 'own' }).map((q) => q.id), ['OWN-X']);
});

// ---------- own questions ----------

const filled = (type: Draft['type']): Draft => {
  const d = emptyDraft(type, 1, ['gk']);
  d.question = type === 'fill' ? '"The LORD is my ____."' : 'A test question?';
  d.answer = type === 'tf' ? 'True' : type === 'num' ? '12' : 'Answer';
  d.wrong = type === 'num' ? ['7', '40', '1,000'] : ['One', 'Two', 'Three'];
  d.clues = ['Clue one', 'Clue two', 'Clue three'];
  d.items = ['First', 'Second', 'Third'];
  d.pairs = [['A', '1'], ['B', '2'], ['', '']];
  d.gender = 'm';
  d.reference = 'Psalm 23:1';
  return d;
};

test('a valid question of every type except Picture can be built (acceptance test 6)', () => {
  for (const type of OWN_TYPES) {
    const { question, errors } = buildQuestion(filled(type), id());
    assert.ok(question, `${type}: ${JSON.stringify(errors)}`);
    assert.equal(question.source, 'own');
    assert.equal(question.book, 'Psalms');
    assert.equal(question.testament, 'OT');
  }
  const num = buildQuestion(filled('num'), id()).question!;
  assert.deepEqual(num.choice_order, ['7', '12', '40', '1,000']);
});

test('save checks from spec section 7', () => {
  const err = (d: Draft) => buildQuestion(d, id()).errors;
  assert.equal(err({ ...filled('mc'), question: '  ' }).question, 'errQuestion');
  assert.equal(err({ ...filled('mc'), answer: '' }).answer, 'errAnswer');
  assert.equal(err({ ...filled('mc'), wrong: ['One', 'One', 'Two'] }).wrong, 'errDistinct');
  assert.equal(err({ ...filled('mc'), wrong: ['answer', 'One', 'Two'] }).wrong, 'errDistinct');
  assert.equal(err({ ...filled('mc'), wrong: ['One', '', 'Two'] }).wrong, 'errWrong');
  assert.equal(err({ ...filled('tf'), answer: 'Maybe' }).answer, 'errTf');
  assert.equal(err({ ...filled('order'), items: ['Same', 'same', ''] }).items, 'errItems');
  assert.equal(err({ ...filled('rapid'), items: ['Only one', '', ''] }).items, 'errItems');
  assert.equal(err({ ...filled('match'), pairs: [['A', '1'], ['B', '']] }).pairs, 'errPairs');
  assert.equal(err({ ...filled('fill'), question: 'No gap here' }).question, 'errFillGap');
  assert.equal(err({ ...filled('num'), wrong: ['seven', '40', '9'] }).wrong, 'errNum');
  assert.equal(err({ ...filled('mc'), reference: 'Hezekiah 4:1' }).reference, 'errRef');
  assert.equal(err({ ...filled('whoami'), gender: '' }).gender, 'errGender');
  assert.equal(err({ ...filled('mc'), topics: [] }).topics, 'errTopic');
  assert.ok(buildQuestion({ ...filled('mc'), reference: '' }, id()).question, 'reference is optional for own questions');
});

test('editing: a stored question turns back into the same draft', () => {
  for (const type of OWN_TYPES) {
    const q = buildQuestion(filled(type), 'OWN-E')!.question!;
    const again = buildQuestion(draftFrom(q), 'OWN-E').question;
    assert.deepEqual(again, q, type);
  }
});

test('paste: 20 lines with 2 faulty adds 18 and returns the 2 (acceptance test 7)', () => {
  const good = [
    ...Array.from({ length: 12 }, (_, i) => `Question ${i}? | Right ${i} | Wrong A${i} | Wrong B${i} | Wrong C${i} | John 3:16`),
    ...Array.from({ length: 4 }, (_, i) => `Statement ${i}. | ${i % 2 ? 'False' : 'true'} | Genesis 1:1`),
    ...Array.from({ length: 2 }, (_, i) => `Short answer | Why ${i}? | Because ${i}. | Acts 2:4`),
  ];
  const bad = ['Who built the ark? | Noah | Moses | Abraham | Genesis 6:14', 'Statement | Maybe | Genesis 1:1'];
  const lines = [...good.slice(0, 9), bad[0], ...good.slice(9), bad[1]];
  assert.equal(lines.length, 20);
  const r = parsePaste(lines.join('\n'), { level: 2, topics: ['cl'] }, id);
  assert.equal(r.questions.length, 18);
  assert.deepEqual(r.failed, bad);
  assert.ok(r.questions.every((q) => q.level === 2 && q.topics[0] === 'cl' && q.min_age === 10));
  assert.equal(r.questions.filter((q) => q.type === 'tf').length, 4);
  assert.equal(r.questions.filter((q) => q.type === 'short').length, 2);
  assert.equal(r.questions.find((q) => q.type === 'tf')!.answer, 'True');
});

test('paste: lines with an unknown reference or repeated choices fail', () => {
  const r = parsePaste(['Q? | A | B | C | D | Hezekiah 1:1', 'Q? | A | A | C | D | John 1:1', 'Q? | A | B | C | D |'].join('\n'), { level: 1, topics: ['gk'] }, id);
  assert.equal(r.questions.length, 0);
  assert.equal(r.failed.length, 3);
});
