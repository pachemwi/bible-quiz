// Stage 4: filters, already asked (acceptance test 5), own questions of every
// type (test 6), paste (test 7), bank screen and saved quizzes.
import { readFileSync } from 'node:fs';
import { startApp, makeChecker, assert, noSideScroll, readStore, OUT } from './lib.mjs';

const bank = JSON.parse(readFileSync('public/data/bank-v1.json', 'utf8'));
const Q = bank.questions;
const { base, page, pageErrors, stop } = await startApp(4181);
const { check, finish } = makeChecker();

const matchCount = async () => Number((await page.getByTestId('match-count').innerText()).match(/\d+/)?.[0] ?? 0);
async function openMore() {
  if (!(await page.locator('#f-type').count())) await page.getByRole('button', { name: /More filters/ }).click();
}
const startPractice = () => page.getByTestId('mode-practice').getByRole('button', { name: 'Start' }).click();

// Plays a practice to the end by picking the first choice each time.
async function playThrough() {
  const ids = [];
  for (;;) {
    const art = page.getByTestId('question');
    await art.waitFor();
    ids.push(await art.getAttribute('data-qid'));
    if (await page.getByRole('button', { name: 'Show the model answer' }).count()) {
      await page.getByRole('button', { name: 'Show the model answer' }).click();
      await page.getByRole('button', { name: /Yes, I was right/ }).click();
    } else if (await page.getByRole('button', { name: 'Check my answer' }).count()) {
      // order: tap all in shown order; match: tap left/right rows in order
      const btns = art.locator('button.choice:not([disabled])');
      if (await art.locator('.match-grid').count()) {
        const n = (await art.locator('.match-grid ul').first().locator('button').count());
        for (let i = 0; i < n; i++) {
          await art.locator('.match-grid ul').nth(0).locator('button').nth(i).click();
          await art.locator('.match-grid ul').nth(1).locator('button:not(.is-picked)').first().click();
        }
      } else {
        while (await btns.count()) await btns.first().click();
      }
      await page.getByRole('button', { name: 'Check my answer' }).click();
    } else {
      await art.locator('button.choice').first().click();
    }
    const next = page.getByTestId('next');
    const label = await next.innerText();
    await next.click();
    if (label.includes('See my score')) break;
  }
  return ids;
}

console.log('\nStage 4 end-to-end checks (Chrome, 360 px wide)\n');
await page.goto(base);
await page.getByTestId('bank-summary').waitFor();

// ---------- filters ----------
await check('age group filter follows the spec table (4 to 6 = youngest age 4 only)', async () => {
  await page.selectOption('#f-age', '4-6');
  assert((await matchCount()) === Q.filter((q) => q.min_age === 4).length, `count ${await matchCount()}`);
  await page.selectOption('#f-age', 'adult');
  assert((await matchCount()) === Q.filter((q) => q.min_age >= 10).length, `adult count ${await matchCount()}`);
  await page.selectOption('#f-age', 'any');
});

await check('testament, section, topic and type filters combine, and the count updates', async () => {
  await openMore();
  await page.selectOption('#f-testament', 'NT');
  await page.selectOption('#f-section', 'gospels');
  await page.selectOption('#f-topic', 'mi');
  await page.selectOption('#f-type', 'mc');
  const expected = Q.filter((q) => q.testament === 'NT' && q.section === 'gospels' && q.topics.includes('mi') && q.type === 'mc').length;
  assert(expected > 0 && (await matchCount()) === expected, `${await matchCount()} vs ${expected}`);
  await noSideScroll(page);
  await page.screenshot({ path: `${OUT}/play-filters-360.png`, fullPage: true });
});

await check('choices are remembered after closing and reopening the app', async () => {
  await page.reload();
  await page.getByTestId('match-count').waitFor();
  assert((await page.locator('#f-type').inputValue()) === 'mc', 'type not remembered');
  await page.getByRole('button', { name: 'Clear filters' }).click();
  assert((await matchCount()) === 504, `after clear ${await matchCount()}`);
});

// ---------- acceptance test 5: already asked ----------
let firstIds = [];
await check('a question asked in one quiz does not appear in the next while "Leave out" is on (test 5)', async () => {
  await page.check('#f-skip');
  await page.selectOption('#f-count', '20');
  await startPractice();
  firstIds = await playThrough();
  assert(firstIds.length === 20, `${firstIds.length} asked`);
  await page.getByRole('button', { name: 'Back to Play' }).click();
  await page.getByTestId('match-count').waitFor();
  assert((await page.getByTestId('asked-count').innerText()).includes('20 questions have been asked'), 'asked count');
  assert((await matchCount()) === 504 - 20, `match ${await matchCount()}`);
  await startPractice();
  const second = await playThrough();
  const repeats = second.filter((id) => firstIds.includes(id));
  assert(repeats.length === 0, `repeated: ${repeats.join(', ')}`);
  await page.getByRole('button', { name: 'Back to Play' }).click();
});

await check('Start fresh lets every question be asked again', async () => {
  await page.getByRole('button', { name: 'Start fresh' }).click();
  await page.getByText('All questions can be asked again').waitFor();
  assert((await matchCount()) === 504, `match ${await matchCount()}`);
  await page.uncheck('#f-skip');
});

await check('"Questions answered wrongly" offers only the wrong list', async () => {
  const wrong = (await readStore(page, 'marks')).filter((m) => m.wrong).length;
  await page.selectOption('#f-source', 'wrong');
  assert(wrong > 0 && (await matchCount()) === wrong, `${await matchCount()} vs ${wrong}`);
  await page.selectOption('#f-source', 'all');
});

// ---------- acceptance test 6: own question of every type ----------
const TYPES = ['mc', 'who', 'dyk', 'tf', 'whoami', 'fill', 'where', 'order', 'match', 'rapid', 'riddle', 'find', 'book', 'short', 'odd', 'num'];
async function fillForm(type) {
  await page.selectOption('#q-type', type);
  const qText = type === 'fill' ? `"Test verse for ${type} with a ____ here."` : `TEST ${type} question?`;
  if (type === 'whoami') {
    for (let i = 1; i <= 3; i++) await page.getByLabel(`Clue ${i}`, { exact: true }).fill(`TEST clue ${i}`);
    await page.fill('#q-answer', 'TEST person');
    await page.getByLabel('A man').check();
  } else {
    await page.fill('#q-question', qText);
  }
  if (type === 'tf') await page.getByLabel('True', { exact: true }).check();
  if (['mc', 'who', 'dyk', 'fill', 'where', 'riddle', 'find', 'book', 'odd', 'num', 'short'].includes(type)) {
    await page.fill('#q-answer', type === 'num' ? '12' : 'Right one');
  }
  if (['mc', 'who', 'dyk', 'fill', 'where', 'riddle', 'find', 'book', 'odd', 'num'].includes(type)) {
    const w = type === 'num' ? ['3', '40', '1,000'] : ['Wrong one', 'Wrong two', 'Wrong three'];
    for (let i = 1; i <= 3; i++) await page.getByLabel(`Wrong choice ${i}`).fill(w[i - 1]);
  }
  if (type === 'order' || type === 'rapid') for (let i = 1; i <= 3; i++) await page.getByLabel(`Item ${i}`, { exact: true }).fill(`TEST item ${i}`);
  if (type === 'match') for (let i = 1; i <= 2; i++) {
    await page.getByLabel(`Pair ${i}, left`).fill(`L${i}`);
    await page.getByLabel(`Pair ${i}, right`).fill(`R${i}`);
  }
  await page.fill('#q-ref', 'John 3:16');
  const chip = page.locator('label.chip', { hasText: 'Salvation' });
  if (!(await chip.getAttribute('class')).includes('on')) await chip.click();
}

await check('the save checks show clear messages', async () => {
  await page.goto(base + '#/add');
  await page.getByRole('button', { name: 'Save question' }).click();
  const text = await page.getByTestId('question-form').innerText();
  for (const m of ['Write the question.', 'Write the answer.', 'Give three wrong choices.', 'Choose at least one topic.']) assert(text.includes(m), `missing "${m}"`);
  await page.fill('#q-question', 'Same?');
  await page.fill('#q-answer', 'A');
  for (let i = 1; i <= 3; i++) await page.getByLabel(`Wrong choice ${i}`).fill('A');
  await page.getByRole('button', { name: 'Save question' }).click();
  assert((await page.getByTestId('question-form').innerText()).includes('Every choice must be different'), 'distinct check');
});

await check('the teacher can add one question of every type except picture (test 6)', async () => {
  await page.goto(base + '#/play');
  await page.goto(base + '#/add');
  for (const type of TYPES) {
    await fillForm(type);
    await page.getByRole('button', { name: 'Save question' }).click();
    const msg = await page.getByTestId('form-message').innerText();
    assert(msg.includes('Question saved'), `${type}: ${msg} ${await page.getByTestId('question-form').locator('.field-error').allInnerTexts()}`);
  }
  await noSideScroll(page);
  const own = await readStore(page, 'ownQuestions');
  assert(own.length === 16, `${own.length} saved`);
  assert(new Set(own.map((q) => q.type)).size === 16, 'not every type');
  assert(own.every((q) => q.book === 'John' && q.testament === 'NT'), 'reference details not worked out');
});

await check('own questions appear in the bank and can be edited', async () => {
  await page.goto(base + '#/bank');
  await page.selectOption('#b-show', 'own');
  assert((await page.getByTestId('bank-count').innerText()).includes('16 questions'), await page.getByTestId('bank-count').innerText());
  const item = page.getByTestId('bank-item').filter({ hasText: 'TEST mc question?' });
  await item.getByRole('button', { name: 'Edit' }).click();
  await page.fill('#q-question', 'TEST mc question EDITED?');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.getByTestId('bank-list').waitFor();
  await page.selectOption('#b-show', 'own');
  await page.getByTestId('bank-item').filter({ hasText: 'TEST mc question EDITED?' }).waitFor({ timeout: 3000 });
  assert((await readStore(page, 'ownQuestions')).length === 16, 'edit created a copy');
});

let quizIds = [];
await check('own questions can be used in a saved quiz, which keeps its order', async () => {
  await page.getByRole('button', { name: /Build a quiz/ }).click();
  await page.fill('#quiz-name', 'My test quiz');
  // (Practice leaves out Rapid fire, so the quiz uses types Practice can play.)
  for (const text of ['TEST tf question?', 'TEST mc question EDITED?', 'TEST order question?']) {
    const item = page.getByTestId('bank-item').filter({ hasText: text });
    await item.getByRole('button', { name: /Add to quiz/ }).click();
    quizIds.push(await item.getAttribute('data-qid'));
  }
  await page.getByRole('button', { name: 'Save quiz' }).click();
  await page.getByText('Quiz saved.').waitFor();
  await page.getByRole('button', { name: 'Stop building' }).click();
  await page.getByTestId('quiz-row').filter({ hasText: 'My test quiz' }).getByRole('button', { name: /Play/ }).click();
  await page.getByTestId('match-count').waitFor();
  assert((await page.locator('#f-source').inputValue()) === 'quiz', 'quiz not chosen');
  assert((await matchCount()) === 3, `quiz count ${await matchCount()}`);
  await startPractice();
  const played = await playThrough();
  assert(JSON.stringify(played) === JSON.stringify(quizIds), `order ${played} vs ${quizIds}`);
  await page.getByRole('button', { name: 'Back to Play' }).click();
  await page.selectOption('#f-source', 'all');
});

await check('deleting an own question removes it from the bank and from quizzes', async () => {
  await page.goto(base + '#/bank');
  await page.selectOption('#b-show', 'own');
  const item = page.locator(`[data-qid="${quizIds[0]}"]`);
  await item.getByRole('button', { name: 'Delete' }).click();
  await item.getByRole('button', { name: 'Yes, delete' }).click();
  await page.waitForFunction((id) => !document.querySelector(`[data-qid="${id}"]`), quizIds[0]);
  assert((await readStore(page, 'ownQuestions')).length === 15, 'not deleted');
  const quiz = (await readStore(page, 'quizzes'))[0];
  assert(quiz.question_ids.length === 2 && !quiz.question_ids.includes(quizIds[0]), 'still in quiz');
});

// ---------- acceptance test 7: paste ----------
await check('paste 20 lines, two faulty: 18 added and 2 left in the box (test 7)', async () => {
  await page.goto(base + '#/add');
  await page.getByRole('tab', { name: 'Paste many questions' }).click();
  const good = [
    ...Array.from({ length: 14 }, (_, i) => `PASTE question ${i}? | Right ${i} | Wrong A${i} | Wrong B${i} | Wrong C${i} | Acts 2:${i + 1}`),
    ...Array.from({ length: 2 }, (_, i) => `PASTE statement ${i}. | True | Genesis 1:1`),
    ...Array.from({ length: 2 }, (_, i) => `Short answer | PASTE why ${i}? | Because ${i}. | Romans 5:8`),
  ];
  const bad = ['PASTE broken line | only | three', 'PASTE bad ref? | A | B | C | D | Hezekiah 1:1'];
  await page.fill('#paste-text', [...good.slice(0, 5), bad[0], ...good.slice(5), bad[1]].join('\n'));
  await page.getByRole('button', { name: 'Add these questions' }).click();
  const result = await page.getByTestId('paste-result').innerText();
  assert(result.includes('18 questions added') && result.includes('2 lines could not be read'), result);
  const left = (await page.inputValue('#paste-text')).split('\n');
  assert(JSON.stringify(left) === JSON.stringify(bad), `left in box: ${left}`);
  const own = await readStore(page, 'ownQuestions');
  assert(own.filter((q) => q.question.startsWith('PASTE')).length === 18, 'not stored');
});

// ---------- bank: search, favourites, hide ----------
await check('search, favourite and hide in the bank', async () => {
  await page.goto(base + '#/bank');
  await page.fill('#b-search', 'first day');
  const first = page.locator('[data-qid="QB0001"]');
  await first.waitFor();
  await first.getByRole('button', { name: /Favourite/ }).click();
  await page.locator('[data-qid="QB0001"] [aria-pressed="true"]').waitFor();
  await page.fill('#b-search', '');
  await page.selectOption('#b-show', 'favourites');
  assert((await page.getByTestId('bank-count').innerText()).includes('1 question'), 'favourites');
  await page.selectOption('#b-show', 'all');
  await page.locator('[data-qid="QB0002"]').getByRole('button', { name: 'Hide' }).click();
  await page.waitForFunction(() => !document.querySelector('[data-qid="QB0002"]'));
  await page.selectOption('#b-show', 'hidden');
  await page.locator('[data-qid="QB0002"]').waitFor();
  assert((await page.locator('[data-qid="QB0002"] button', { hasText: 'Delete' }).count()) === 0, 'supplied question can be deleted');
  await noSideScroll(page);
  await page.screenshot({ path: `${OUT}/bank-360.png`, fullPage: false });
});

await check('hidden questions are left out of play; favourites can be played', async () => {
  await page.goto(base + '#/play');
  await page.getByTestId('match-count').waitFor();
  const total = 504 + 15 + 18 - 1;
  assert((await matchCount()) === total, `${await matchCount()} vs ${total}`);
  await page.selectOption('#f-source', 'favourites');
  assert((await matchCount()) === 1, 'favourites count');
  await page.selectOption('#f-source', 'all');
});

await check('Add 10 at random fills the quiz builder', async () => {
  await page.goto(base + '#/bank');
  await page.getByRole('button', { name: /Build a quiz/ }).click();
  await page.getByRole('button', { name: 'Add 10 at random' }).click();
  assert((await page.getByTestId('builder-count').innerText()).includes('10 in this quiz'), 'not 10');
  await page.fill('#quiz-name', 'Random ten');
  await page.getByRole('button', { name: 'Save quiz' }).click();
  await page.getByText('Quiz saved.').waitFor();
  assert((await page.getByTestId('quiz-row').count()) === 2, 'quiz not listed');
});

await check('a saved quiz can be deleted after confirming', async () => {
  const row = page.getByTestId('quiz-row').filter({ hasText: 'Random ten' });
  await row.getByRole('button', { name: 'Delete' }).click();
  await row.getByRole('button', { name: 'Yes, delete' }).click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="quiz-row"]').length === 1);
});

await check('no script errors', async () => assert(pageErrors.length === 0, pageErrors.join(' | ')));

await page.goto(base + '#/add');
await page.selectOption('#q-type', 'match');
await page.screenshot({ path: `${OUT}/add-match-360.png`, fullPage: true });

await stop();
process.exit(finish() ? 1 : 0);
