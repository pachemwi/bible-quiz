// Stage 1: builds the question bank the app ships (spec sections 13, 17.3 and 18).
//
// Reads   data/appendix-a.txt          the 504 supplied questions (spec Appendix A)
//         data/whoami-gender.json      gender for Who am I? characters
//         data/source/engwebp_vpl.txt  World English Bible (public domain), eBible.org
// Writes  public/data/bank-v1.json     the question bank
//         public/data/verses-web-v1.json  WEB text for every referenced passage (Read the verse)
//         data/export/bible-quiz-bank-v1.xlsx  spreadsheet copy (spec section 21.2)
//         data/export/bank-report.txt  check results
//
// Run with: npm run bank   (exits with an error if any check fails)

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import ExcelJS from 'exceljs';
import { parseReference, testamentOf, SECTIONS } from '../src/bible/books.ts';
import {
  QUESTION_TYPES, TOPIC_CODES,
  type Question, type QuestionType, type TopicCode, type Level, type MinAge,
  type QuestionBank, type VerseFile,
} from '../src/bank/types.ts';

const BANK_VERSION = 1;

// Expected counts from the specification (Appendix A table and section 8).
const EXPECTED_TOTAL = 504;
const EXPECTED_TYPES: Record<QuestionType, number> = {
  mc: 139, who: 46, dyk: 34, tf: 36, whoami: 25, fill: 34, where: 22, order: 15, match: 14,
  rapid: 13, riddle: 16, find: 18, book: 20, short: 19, pic: 14, odd: 15, num: 24,
};
const EXPECTED_TOPICS: Record<TopicCode, number> = {
  cr: 17, ch: 132, pl: 53, mi: 49, pa: 17, je: 103, di: 39, pr: 58, kj: 66, wo: 55,
  ki: 31, ps: 21, bp: 25, cl: 72, pf: 42, hs: 22, sa: 35, mv: 45, gk: 48,
};
// Pictures listed in spec Appendix B.
const PICTURES = ['ark', 'bow', 'bush', 'sling', 'fish', 'law', 'lunch', 'ladder', 'basket', 'tomb', 'star', 'shield', 'flames', 'house'];

// Types that are answered by picking from four choices, so need three wrong choices.
const CHOICE_TYPES: QuestionType[] = ['mc', 'who', 'dyk', 'fill', 'where', 'riddle', 'find', 'book', 'pic', 'odd', 'num'];
const LIST_TYPES: QuestionType[] = ['order', 'match', 'rapid'];

const errors: string[] = [];
const warnings: string[] = [];
const err = (id: string, msg: string) => errors.push(`${id}: ${msg}`);
const warn = (id: string, msg: string) => warnings.push(`${id}: ${msg}`);
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

// ---------- WEB text ----------
const web = new Map<string, string>(); // "GEN 1:1" -> text
for (const line of readFileSync('data/source/engwebp_vpl.txt', 'utf8').split(/\r?\n/)) {
  const m = /^(\w{3}) (\d+:\d+) (.*)$/.exec(line);
  if (m) web.set(`${m[1]} ${m[2]}`, m[3].trim());
}
if (web.size < 31000) errors.push(`WEB source: only ${web.size} verses read; file may be damaged`);

// ---------- Gender tags ----------
const genderFile = JSON.parse(readFileSync('data/whoami-gender.json', 'utf8')) as Record<string, { answer: string; gender: 'm' | 'f' }>;
const numValues = JSON.parse(readFileSync('data/num-values.json', 'utf8')) as Record<string, Record<string, number>>;

// ---------- Parse Appendix A ----------
const lines = readFileSync('data/appendix-a.txt', 'utf8').split(/\r?\n/).filter((l) => l.trim() !== '');
const questions: Question[] = [];
const passages: VerseFile['passages'] = {};
const seenIds = new Set<string>();
const seenText = new Map<string, string>();

for (const line of lines) {
  const f = line.split(' | ').map((s) => s.trim());
  const id = f[0] ?? '(no id)';
  if (f.length !== 11) {
    err(id, `has ${f.length} fields, expected 11`);
    continue;
  }
  const [, type, levelS, ageS, question, answer, wrongS, reference, explanation, topicsS, picture] = f;

  // id
  if (!/^QB\d{4}$/.test(id)) err(id, 'id is not in the form QB0000');
  if (seenIds.has(id)) err(id, 'id is used twice');
  seenIds.add(id);

  // type, level, age
  if (!QUESTION_TYPES.includes(type as QuestionType)) err(id, `unknown type "${type}"`);
  const qt = type as QuestionType;
  const level = Number(levelS) as Level;
  if (![1, 2, 3].includes(level)) err(id, `level "${levelS}" is not 1, 2 or 3`);
  const minAge = Number(ageS) as MinAge;
  if (![4, 7, 10, 13].includes(minAge)) err(id, `min_age "${ageS}" is not 4, 7, 10 or 13`);
  const youngFriendly = ['mc', 'tf', 'pic', 'riddle', 'odd', 'where', 'num'];
  const expectedAge = level === 1 ? (youngFriendly.includes(qt) ? 4 : 7) : level === 2 ? 10 : 13;
  if (minAge !== expectedAge) warn(id, `min_age ${minAge} differs from the spec section 8 rule (${expectedAge})`);

  // question and answer (spec section 7 check 1)
  if (!question) err(id, 'question is empty');
  if (!answer) err(id, 'answer is empty');
  const dupOf = seenText.get(norm(question));
  if (dupOf && !['order', 'match', 'rapid', 'pic'].includes(qt)) warn(id, `same question text as ${dupOf}`);
  seenText.set(norm(question), id);

  // wrong choices (spec section 7 check 2)
  const wrong = wrongS ? wrongS.split(';').map((s) => s.trim()) : [];
  if (CHOICE_TYPES.includes(qt)) {
    if (wrong.length !== 3) err(id, `${qt} needs 3 wrong choices, has ${wrong.length}`);
    const all = [answer, ...wrong].map(norm);
    if (new Set(all).size !== all.length) err(id, 'choices are not all different from each other and from the answer');
    if (wrong.some((w) => !w)) err(id, 'a wrong choice is empty');
  } else if (wrong.length) {
    warn(id, `${qt} questions do not use wrong choices, but ${wrong.length} are given`);
  }

  // type-specific checks
  if (qt === 'tf' && answer !== 'True' && answer !== 'False') err(id, 'True or false answer must be True or False');
  if (LIST_TYPES.includes(qt)) {
    const items = answer.split(';').map((s) => s.trim()).filter(Boolean);
    if (new Set(items.map(norm)).size < 2) err(id, `${qt} needs at least two different items`);
    if (new Set(items.map(norm)).size !== items.length) err(id, `${qt} has a repeated item`);
    if (qt === 'match') {
      for (const pair of items) {
        const parts = pair.split('=');
        if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) err(id, `match pair "${pair}" is not "left=right"`);
      }
      const rights = items.map((p) => norm(p.split('=')[1] ?? ''));
      if (new Set(rights).size !== rights.length) err(id, 'match has two pairs with the same right side');
    }
  }
  if (qt === 'fill' && !question.includes('____')) err(id, 'Finish the verse question has no ____ gap');
  let choiceOrder: string[] | undefined;
  if (qt === 'num') {
    // Work out the ascending display order once, here, so the app never has to guess.
    const words = numValues[id] ?? {};
    const valued = [answer, ...wrong].map((c) => {
      const v = /^\d{1,3}(,\d{3})*$|^\d+$/.test(c) ? Number(c.replace(/,/g, '')) : words[c];
      if (v === undefined) err(id, `Bible numbers choice "${c}" is not a number and has no value in data/num-values.json`);
      return { c, v: v ?? 0 };
    });
    if (new Set(valued.map((x) => x.v)).size !== valued.length) err(id, 'two Bible numbers choices have the same value');
    choiceOrder = valued.sort((a, b) => a.v - b.v).map((x) => x.c);
  }
  if (qt === 'whoami') {
    const clues = question.split(';').map((s) => s.trim()).filter(Boolean);
    if (clues.length < 2) err(id, 'Who am I? needs at least two clues');
    if (!genderFile[id]) err(id, 'Who am I? has no gender tag in data/whoami-gender.json');
    else if (genderFile[id].answer !== answer) err(id, `gender file says "${genderFile[id].answer}" but the answer is "${answer}"`);
  }
  if (qt === 'pic') {
    if (!picture) err(id, 'Picture quiz has no picture name');
    else if (!PICTURES.includes(picture)) err(id, `picture "${picture}" is not in Appendix B`);
  } else if (picture) {
    warn(id, `has a picture "${picture}" but is not a Picture quiz`);
  }

  // topics
  const topics = topicsS.split(',').map((s) => s.trim()).filter(Boolean) as TopicCode[];
  if (!topics.length) err(id, 'has no topics');
  for (const t of topics) if (!TOPIC_CODES.includes(t)) err(id, `unknown topic "${t}"`);
  if (new Set(topics).size !== topics.length) warn(id, 'a topic is listed twice');

  // reference and verse text
  const ref = parseReference(reference);
  if (!ref) {
    err(id, `reference "${reference}" cannot be read`);
    continue;
  }
  const verses: [number, string][] = [];
  if (ref.verseStart === undefined) {
    for (let v = 1; web.has(`${ref.book.code} ${ref.chapter}:${v}`); v++) verses.push([v, web.get(`${ref.book.code} ${ref.chapter}:${v}`)!]);
  } else {
    for (let v = ref.verseStart; v <= ref.verseEnd!; v++) {
      const text = web.get(`${ref.book.code} ${ref.chapter}:${v}`);
      if (text === undefined) err(id, `reference "${reference}": verse ${ref.chapter}:${v} does not exist in ${ref.book.name}`);
      else verses.push([v, text]);
    }
  }
  if (verses.length) passages[reference] = verses;
  if (verses.length > 12) warn(id, `reference "${reference}" covers ${verses.length} verses`);

  const isQuotation = qt === 'fill' || qt === 'who' || /["“”]/.test(question);

  questions.push({
    id,
    type: qt,
    question,
    answer,
    wrong,
    reference,
    explanation,
    level,
    min_age: minAge,
    topics,
    ...(isQuotation ? { translation: 'NKJV' } : {}),
    ...(picture ? { picture } : {}),
    source: 'supplied',
    book: ref.book.name,
    testament: testamentOf(ref.book),
    section: ref.book.section,
    ...(qt === 'whoami' && genderFile[id] ? { gender: genderFile[id].gender } : {}),
    ...(choiceOrder ? { choice_order: choiceOrder } : {}),
  });
}

// ---------- Count checks (spec section 19 test 2) ----------
if (questions.length !== EXPECTED_TOTAL) errors.push(`TOTAL: ${questions.length} questions, expected ${EXPECTED_TOTAL}`);
const typeCounts = Object.fromEntries(QUESTION_TYPES.map((t) => [t, 0])) as Record<QuestionType, number>;
const topicCounts = Object.fromEntries(TOPIC_CODES.map((t) => [t, 0])) as Record<TopicCode, number>;
for (const q of questions) {
  typeCounts[q.type]++;
  for (const t of q.topics) topicCounts[t]++;
}
for (const t of QUESTION_TYPES) if (typeCounts[t] !== EXPECTED_TYPES[t]) errors.push(`TYPE ${t}: ${typeCounts[t]} questions, expected ${EXPECTED_TYPES[t]}`);
for (const t of TOPIC_CODES) if (topicCounts[t] !== EXPECTED_TOPICS[t]) errors.push(`TOPIC ${t}: ${topicCounts[t]} questions, expected ${EXPECTED_TOPICS[t]}`);

// Who am I?: each gender needs at least 3 other characters for wrong choices.
const whoami = questions.filter((q) => q.type === 'whoami');
for (const g of ['m', 'f'] as const) {
  const n = new Set(whoami.filter((q) => q.gender === g).map((q) => norm(q.answer))).size;
  if (n > 0 && n < 4) errors.push(`WHOAMI: only ${n} characters of gender ${g}; need at least 4 for 3 wrong choices`);
}

// ---------- Choice pattern check (spec section 18.3) ----------
const choiceQs = questions.filter((q) => CHOICE_TYPES.includes(q.type) && q.type !== 'num');
const longest = choiceQs.filter((q) => q.wrong.every((w) => q.answer.length > w.length)).length;
const longestPct = Math.round((longest / choiceQs.length) * 100);
const lengthNote = `Answer is the longest choice in ${longest} of ${choiceQs.length} choice questions (${longestPct}%). With 4 choices, about 25% is expected by chance.`;
if (longestPct > 40) warnings.push(`PATTERN: ${lengthNote} Learners may learn to pick the longest choice.`);

// ---------- Write outputs ----------
mkdirSync('public/data', { recursive: true });
mkdirSync('data/export', { recursive: true });

const bank: QuestionBank = { version: BANK_VERSION, built: new Date().toISOString().slice(0, 10), count: questions.length, questions };
writeFileSync(`public/data/bank-v${BANK_VERSION}.json`, JSON.stringify(bank));

const verseFile: VerseFile = {
  translation: 'WEB',
  credit: 'World English Bible (WEB), public domain. Text from eBible.org.',
  passages,
};
writeFileSync(`public/data/verses-web-v${BANK_VERSION}.json`, JSON.stringify(verseFile));

// Spreadsheet
const wb = new ExcelJS.Workbook();
wb.creator = 'Bible Quiz Bank';
const ws = wb.addWorksheet('Questions', { views: [{ state: 'frozen', ySplit: 1 }] });
ws.columns = [
  { header: 'id', key: 'id', width: 9 },
  { header: 'type', key: 'type', width: 8 },
  { header: 'level', key: 'level', width: 6 },
  { header: 'min_age', key: 'min_age', width: 8 },
  { header: 'question', key: 'question', width: 60 },
  { header: 'answer', key: 'answer', width: 30 },
  { header: 'wrong', key: 'wrong', width: 40 },
  { header: 'reference', key: 'reference', width: 22 },
  { header: 'explanation', key: 'explanation', width: 40 },
  { header: 'topics', key: 'topics', width: 12 },
  { header: 'picture', key: 'picture', width: 9 },
  { header: 'gender', key: 'gender', width: 7 },
  { header: 'translation', key: 'translation', width: 11 },
  { header: 'book', key: 'book', width: 16 },
  { header: 'testament', key: 'testament', width: 10 },
  { header: 'section', key: 'section', width: 18 },
  { header: 'source', key: 'source', width: 9 },
];
const sectionName = new Map(SECTIONS.map((s) => [s.code, s.name]));
for (const q of questions) {
  ws.addRow({
    ...q,
    wrong: q.wrong.join(';'),
    topics: q.topics.join(','),
    section: sectionName.get(q.section),
  });
}
ws.getRow(1).font = { bold: true };
ws.autoFilter = { from: 'A1', to: 'Q1' };
await wb.xlsx.writeFile(`data/export/bible-quiz-bank-v${BANK_VERSION}.xlsx`);

// Report
const report = [
  `Bible Quiz Bank build report — bank version ${BANK_VERSION}, ${bank.built}`,
  '',
  `Questions: ${questions.length} (expected ${EXPECTED_TOTAL})`,
  `Passages with WEB text: ${Object.keys(passages).length}`,
  '',
  'By type:',
  ...QUESTION_TYPES.map((t) => `  ${t.padEnd(7)} ${String(typeCounts[t]).padStart(4)}   expected ${EXPECTED_TYPES[t]}`),
  '',
  'By topic:',
  ...TOPIC_CODES.map((t) => `  ${t.padEnd(7)} ${String(topicCounts[t]).padStart(4)}   expected ${EXPECTED_TOPICS[t]}`),
  '',
  'By testament:',
  `  OT ${questions.filter((q) => q.testament === 'OT').length}, NT ${questions.filter((q) => q.testament === 'NT').length}`,
  '',
  'By section:',
  ...SECTIONS.map((s) => `  ${s.name.padEnd(18)} ${questions.filter((q) => q.section === s.code).length}`),
  '',
  lengthNote,
  '',
  `ERRORS (${errors.length}):`,
  ...(errors.length ? errors.map((e) => '  ' + e) : ['  none']),
  '',
  `WARNINGS (${warnings.length}):`,
  ...(warnings.length ? warnings.map((w) => '  ' + w) : ['  none']),
  '',
].join('\n');
writeFileSync('data/export/bank-report.txt', report);
console.log(report);

if (errors.length) {
  console.error(`Bank build FAILED with ${errors.length} error(s).`);
  process.exit(1);
}
console.log('Bank build passed.');
