// Stage 3: every question type in Practice, feedback, Read the verse, score,
// study-again list, saved result and marks, and Flash cards.
import { readFileSync } from 'node:fs';
import { startApp, makeChecker, assert, noSideScroll, readStore, OUT } from './lib.mjs';

const bank = JSON.parse(readFileSync('public/data/bank-v1.json', 'utf8'));
const verses = JSON.parse(readFileSync('public/data/verses-web-v1.json', 'utf8'));
const byId = new Map(bank.questions.map((q) => [q.id, q]));
const TYPE_NAMES = {
  mc: 'Multiple choice', who: 'Who said it?', dyk: 'Did you know?', tf: 'True or false', whoami: 'Who am I?',
  fill: 'Finish the verse', where: 'Where did it happen?', order: 'Put in order', match: 'Match the pairs',
  riddle: 'Bible riddles', find: 'Find the Scripture', book: 'Which book?', short: 'Short answer',
  pic: 'Picture quiz', odd: 'Odd one out', num: 'Bible numbers',
};
const split = (s) => s.split(';').map((x) => x.trim()).filter(Boolean);
const choice = (page, text) => page.locator('[data-testid="question"] button.choice', { has: page.locator('.choice-text', { hasText: new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) });

const { base, page, pageErrors, stop } = await startApp(4180);
const { check, finish } = makeChecker();

// Answer the question on screen, rightly or wrongly. Returns the question.
async function answer(wantRight) {
  const art = page.getByTestId('question');
  await art.waitFor();
  const q = byId.get(await art.getAttribute('data-qid'));
  switch (q.type) {
    case 'order': {
      const correct = split(q.answer);
      const order = wantRight ? correct : await art.locator('button.choice .choice-text').allInnerTexts(); // shown order is never correct
      for (const item of order) await choice(page, item).click();
      await page.getByRole('button', { name: 'Check my answer' }).click();
      break;
    }
    case 'match': {
      const pairs = split(q.answer).map((p) => p.split('=').map((s) => s.trim()));
      const rights = pairs.map((p) => p[1]);
      for (let i = 0; i < pairs.length; i++) {
        const partner = wantRight ? rights[i] : rights[(i + 1) % rights.length];
        await choice(page, pairs[i][0]).click();
        await choice(page, partner).click();
      }
      await page.getByRole('button', { name: 'Check my answer' }).click();
      break;
    }
    case 'short':
      await page.getByRole('button', { name: 'Show the model answer' }).click();
      await page.getByRole('button', { name: wantRight ? /Yes, I was right/ : /No, not this time/ }).click();
      break;
    default: {
      const texts = await art.locator('button.choice .choice-text').allInnerTexts();
      const pick = wantRight ? q.answer : texts.find((x) => x !== q.answer);
      await choice(page, pick).click();
    }
  }
  return q;
}

console.log('\nStage 3 end-to-end checks (Chrome, 360 px wide)\n');

await page.goto(base);
await page.getByTestId('bank-summary').waitFor();

// Choose a question type (opens "More filters" if needed).
async function setType(type) {
  await page.getByTestId('match-count').waitFor();
  if (!(await page.locator('#f-type').count())) await page.getByRole('button', { name: /More filters/ }).click();
  await page.locator('#f-type').waitFor();
  await page.selectOption('#f-type', type);
  await page.waitForFunction((t) => document.querySelector('#f-type')?.value === t, type);
}

await check('Practice leaves out Rapid fire lists; Flash cards include it (spec 5.12)', async () => {
  await setType('rapid');
  assert((await page.getByTestId('mode-count-practice').innerText()).includes('No questions'), 'rapid offered in practice');
  assert((await page.getByTestId('mode-count-flash').innerText()).includes('10 questions'), 'rapid missing from flash cards');
  assert(await page.getByTestId('mode-practice').getByRole('button', { name: 'Start' }).isDisabled(), 'practice start not disabled');
});

await check('matching count changes with the choices', async () => {
  await setType('whoami');
  assert((await page.getByTestId('match-count').innerText()).includes('25 questions'), 'whoami count');
  await page.selectOption('#f-level', '3');
  const t = await page.getByTestId('match-count').innerText();
  assert(/[0-9]+ questions match|No questions match/.test(t), t);
  await page.selectOption('#f-level', '0');
});

for (const [type, label] of Object.entries(TYPE_NAMES)) {
  await check(`${label}: right and wrong answers are marked correctly, with answer and reference shown`, async () => {
    await page.goto(base + '#/play');
    await setType(type);
    await page.selectOption('#f-level', '0');
    await page.selectOption('#f-count', '5');
    await page.getByTestId('mode-practice').getByRole('button', { name: 'Start' }).click();
    let expectedRight = 0;
    let expectedWrong = 0;
    for (let i = 0; i < 4; i++) {
      const wantRight = i % 2 === 0;
      const q = await answer(wantRight);
      assert(q.type === type, `got type ${q.type}`);
      const fb = page.getByTestId('feedback');
      await fb.waitFor();
      const verdict = await fb.locator('.verdict').innerText();
      assert(verdict.includes(wantRight ? 'Right!' : 'Not quite.'), `${q.id}: expected ${wantRight ? 'right' : 'wrong'}, got "${verdict}"`);
      assert((await fb.innerText()).includes(`(${q.reference})`), `${q.id}: reference not shown`);
      if (q.explanation) assert((await fb.innerText()).includes(q.explanation.slice(0, 20)), `${q.id}: explanation missing`);
      if (q.type === 'pic') {
        const ok = await page.locator('.q-pic img').evaluate((img) => img.complete && img.naturalWidth > 0);
        assert(ok, `${q.id}: picture did not load`);
      }
      await noSideScroll(page);
      wantRight ? expectedRight++ : expectedWrong++;
      if (i < 3) await page.getByTestId('next').click();
    }
    // finish early: answer the 5th, then see score
    await page.getByTestId('next').click();
    await answer(true);
    expectedRight++;
    await page.getByRole('button', { name: 'See my score' }).click();
    const summary = await page.getByTestId('practice-summary').innerText();
    assert(summary.includes(`You got ${expectedRight} out of 5`), summary.split('\n')[1]);
    const studyItems = await page.getByTestId('study-again').locator(':scope > li').count();
    assert(studyItems === expectedWrong, `study list has ${studyItems}, expected ${expectedWrong}`);
  });
}

await check('practice result is saved with topic scores, and wrong answers are on the wrong list', async () => {
  const results = await readStore(page, 'results');
  assert(results.length === Object.keys(TYPE_NAMES).length, `${results.length} results saved`);
  const r = results[0];
  assert(r.mode === 'practice' && r.total === 5 && r.right === 3 && Object.keys(r.topic_scores).length > 0, JSON.stringify(r));
  const marks = await readStore(page, 'marks');
  const wrong = marks.filter((m) => m.wrong).length;
  assert(wrong === Object.keys(TYPE_NAMES).length * 2, `${wrong} questions on the wrong list`);
  assert(marks.every((m) => m.askedAt), 'askedAt not recorded');
});

await check('player name appears with the score', async () => {
  await page.goto(base + '#/play');
  await setType('tf');
  await page.selectOption('#f-count', '5');
  await page.fill('#practice-name', 'Grace');
  await page.getByTestId('mode-practice').getByRole('button', { name: 'Start' }).click();
  for (let i = 0; i < 5; i++) {
    await answer(true);
    await page.getByTestId('next').click();
  }
  const s = await page.getByTestId('practice-summary').innerText();
  assert(s.includes('Grace, You got 5 out of 5') && s.includes('every question right'), s.split('\n').slice(0, 3).join(' | '));
  const results = await readStore(page, 'results');
  assert(results.some((r) => r.player_name === 'Grace'), 'name not saved');
});

await check('Practise again starts a new set of questions', async () => {
  await page.getByRole('button', { name: 'Practise again' }).click();
  await page.getByTestId('question').waitFor();
  assert((await page.locator('.progress').innerText()).includes('Question 1 of 5'), 'did not restart');
});

await check('Read the verse shows the WEB passage offline and closes', async () => {
  await answer(true);
  const q = byId.get(await page.getByTestId('question').getAttribute('data-qid'));
  await page.getByRole('button', { name: 'Read the verse' }).click();
  const sheet = page.getByTestId('verse-sheet');
  await sheet.locator('.verse-text').waitFor();
  const firstVerse = verses.passages[q.reference][0][1];
  const text = await sheet.innerText();
  assert(text.includes(firstVerse.slice(0, 25)), `verse text missing for ${q.reference}`);
  assert(text.includes('World English Bible'), 'WEB credit missing');
  await page.screenshot({ path: `${OUT}/verse-360.png` });
  await sheet.getByRole('button', { name: 'Close' }).click();
  assert((await page.getByTestId('verse-sheet').count()) === 0, 'sheet did not close');
});

await check('End game returns to Play', async () => {
  await page.getByRole('button', { name: 'End game' }).click();
  await page.getByTestId('mode-practice').waitFor();
});

await check('Who am I?: clues appear one at a time', async () => {
  await setType('whoami');
  await page.getByTestId('mode-practice').getByRole('button', { name: 'Start' }).click();
  await page.getByTestId('question').waitFor();
  assert(byId.get(await page.getByTestId('question').getAttribute('data-qid')).type === 'whoami', 'not a Who am I? question');
  const clues = page.locator('.clues li');
  assert((await clues.count()) === 1, 'more than one clue at first');
  await page.getByRole('button', { name: 'Show the next clue' }).click();
  assert((await clues.count()) === 2, 'next clue did not appear');
  await page.screenshot({ path: `${OUT}/whoami-360.png`, fullPage: true });
  await page.getByRole('button', { name: 'End game' }).click();
});

await check('Flash cards: front, back, Next and Previous', async () => {
  await setType('order');
  await page.selectOption('#f-count', '5');
  await page.getByTestId('mode-flash').getByRole('button', { name: 'Start' }).click();
  const card = page.getByTestId('flashcard');
  const id1 = await card.getAttribute('data-qid');
  const q = byId.get(id1);
  assert((await card.innerText()).includes(q.question), 'front missing question');
  await page.getByRole('button', { name: 'Show the answer' }).click();
  const back = await card.innerText();
  assert(back.includes(`(${q.reference})`), 'back missing reference');
  for (const item of split(q.answer)) assert(back.includes(item), `back missing ${item}`);
  await page.screenshot({ path: `${OUT}/flash-back-360.png`, fullPage: true });
  await page.getByRole('button', { name: /Next/ }).click();
  assert((await card.getAttribute('data-qid')) !== id1, 'Next did not move');
  assert((await card.innerText()).includes(byId.get(await card.getAttribute('data-qid')).question), 'next card not on front');
  await page.getByRole('button', { name: /Previous/ }).click();
  assert((await card.getAttribute('data-qid')) === id1, 'Previous did not go back');
  await noSideScroll(page);
});

await check('Flash cards show Rapid fire lists with the full list on the back', async () => {
  await page.getByRole('button', { name: 'End game' }).click();
  await setType('rapid');
  await page.getByTestId('mode-flash').getByRole('button', { name: 'Start' }).click();
  const card = page.getByTestId('flashcard');
  const q = byId.get(await card.getAttribute('data-qid'));
  await card.click();
  const back = await card.innerText();
  for (const item of split(q.answer)) assert(back.includes(item), `missing ${item}`);
});

await check('reloading during a game goes safely back to Play', async () => {
  await page.reload();
  await page.getByTestId('mode-practice').waitFor({ timeout: 5000 });
});

await check('no script errors', async () => assert(pageErrors.length === 0, pageErrors.join(' | ')));

// screenshots of an answered multiple choice and a match question
await setType('mc');
await page.getByTestId('mode-practice').getByRole('button', { name: 'Start' }).click();
await answer(false);
await page.screenshot({ path: `${OUT}/mc-wrong-360.png`, fullPage: true });
await page.getByRole('button', { name: 'End game' }).click();
await setType('match');
await page.getByTestId('mode-practice').getByRole('button', { name: 'Start' }).click();
await page.screenshot({ path: `${OUT}/match-360.png`, fullPage: true });

await stop();
process.exit(finish() ? 1 : 0);
