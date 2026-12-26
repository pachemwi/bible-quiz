// Stage 6: Results screen, Topics to revise, practising the weakest topic and the
// wrong answers, team games in the topics, name filter and deleting results
// (acceptance test 9).
import { readFileSync } from 'node:fs';
import { startApp, makeChecker, assert, noSideScroll, readStore, OUT } from './lib.mjs';

const bank = JSON.parse(readFileSync('public/data/bank-v1.json', 'utf8'));
const byId = new Map(bank.questions.map((q) => [q.id, q]));
const TOPIC_NAMES = {
  cr: 'Creation', ch: 'Bible characters', pl: 'Bible places', mi: 'Miracles', pa: 'Parables of Jesus', je: 'Life of Jesus',
  di: 'The twelve disciples', pr: 'Prophets', kj: 'Kings and judges', wo: 'Women of the Bible', ki: 'Children and young people',
  ps: 'Psalms and Proverbs', bp: 'Bible promises', cl: 'Christian living', pf: 'Prayer and faith', hs: 'The Holy Spirit',
  sa: 'Salvation', mv: 'Memory verses', gk: 'Books of the Bible and general',
};

const { base, page, pageErrors, stop } = await startApp(4183);
const { check, finish } = makeChecker();

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const choice = (text) => page.locator('[data-testid="question"] button.choice', { has: page.locator('.choice-text', { hasText: new RegExp(`^${esc(text)}$`) }) });

// Answer the multiple-choice question on screen, rightly or wrongly.
async function answer(wantRight) {
  const art = page.getByTestId('question');
  await art.waitFor();
  const q = byId.get(await art.getAttribute('data-qid'));
  const texts = await art.locator('button.choice .choice-text').allInnerTexts();
  await choice(wantRight ? q.answer : texts.find((x) => x !== q.answer)).click();
  await page.getByTestId('feedback').waitFor();
  return q;
}

// Play a whole Practice with this pattern of right (true) and wrong (false) answers.
async function playPractice(pattern) {
  const asked = [];
  for (let i = 0; i < pattern.length; i++) {
    asked.push({ q: await answer(pattern[i]), right: pattern[i] });
    await page.getByTestId('next').click();
  }
  await page.getByTestId('practice-summary').waitFor();
  return asked;
}

const goResults = async () => {
  await page.goto(base + '#/results');
  await page.locator('h1', { hasText: 'Results' }).waitFor();
};
const topicRows = async () =>
  page.getByTestId('topics').locator('.topic-list > li').evaluateAll((lis) =>
    lis.map((li) => `${li.getAttribute('data-topic')} ${li.querySelector('.topic-score').textContent.replace(' out of ', '/')}`),
  );

console.log('\nStage 6 end-to-end checks (Chrome, 360 px wide)\n');
await page.goto(base);
await page.getByTestId('bank-summary').waitFor();

await check('with no results, the Results screen says so', async () => {
  await goResults();
  await page.getByTestId('results-empty').waitFor();
  assert((await page.getByTestId('no-wrong').count()) === 1, 'wrong list should be empty');
  await noSideScroll(page);
});

// Practice of 6 multiple-choice questions as Chanda: right, wrong, wrong, right, right, wrong.
let asked = [];
await check('Practice with some wrong answers is saved with the name and score (test 9)', async () => {
  await page.goto(base + '#/play');
  await page.getByTestId('match-count').waitFor();
  if (!(await page.locator('#f-type').count())) await page.getByRole('button', { name: /More filters/ }).click();
  await page.selectOption('#f-type', 'mc');
  await page.selectOption('#f-count', '10');
  await page.fill('#practice-name', 'Chanda');
  await page.getByTestId('mode-practice').getByRole('button', { name: 'Start' }).click();
  asked = await playPractice([true, false, false, true, true, false, true, true, true, true]);
  await goResults();
  const first = page.getByTestId('result').first();
  const text = await first.innerText();
  assert(text.includes('Practice') && text.includes('Chanda: 7 out of 10'), text);
});

await check('Topics to revise shows right out of asked for each topic, lowest first (test 9)', async () => {
  const want = {};
  for (const { q, right } of asked) for (const tp of q.topics) {
    want[tp] ??= { right: 0, asked: 0 };
    want[tp].asked++;
    if (right) want[tp].right++;
  }
  const rows = await topicRows();
  const expected = Object.entries(want).map(([tp, s]) => `${tp} ${s.right}/${s.asked}`);
  assert(rows.length === expected.length && expected.every((e) => rows.includes(e)), `got ${rows} want ${expected}`);
  const ratios = rows.map((r) => eval(r.split(' ')[1]));
  assert(ratios.every((x, i) => i === 0 || ratios[i - 1] <= x), `not lowest first: ${rows}`);
  assert((await page.getByTestId('topics').innerText()).includes(TOPIC_NAMES[rows[0].split(' ')[0]]), 'topic names missing');
  await noSideScroll(page);
  await page.screenshot({ path: `${OUT}/results-360.png`, fullPage: true });
});

const wrongIds = () => asked.filter((a) => !a.right).map((a) => a.q.id);
await check('the wrong list holds exactly the questions answered wrongly (test 9)', async () => {
  const btn = page.getByTestId('practise-wrong');
  assert((await btn.innerText()).includes('Practise the 3 questions answered wrongly'), await btn.innerText());
  const marks = await readStore(page, 'marks');
  const wrong = marks.filter((m) => m.wrong).map((m) => m.id).sort();
  assert(JSON.stringify(wrong) === JSON.stringify(wrongIds().sort()), `${wrong} vs ${wrongIds()}`);
});

await check('Practise wrong answers plays only those; a right answer takes a question off the list', async () => {
  await page.getByTestId('practise-wrong').click();
  const seen = [];
  const first = await answer(true);
  seen.push(first.id);
  await page.getByTestId('next').click();
  seen.push((await answer(false)).id);
  await page.getByTestId('next').click();
  seen.push((await answer(false)).id);
  await page.getByTestId('next').click();
  await page.getByTestId('practice-summary').waitFor();
  assert(JSON.stringify([...seen].sort()) === JSON.stringify(wrongIds().sort()), `played ${seen}`);
  await page.getByRole('button', { name: 'Back to Results' }).click();
  // Practice started from Results comes back to Results.
  await page.locator('h1', { hasText: 'Results' }).waitFor();
  await page.getByTestId('practise-wrong').waitFor();
  assert((await page.getByTestId('practise-wrong').innerText()).includes('Practise the 2 questions answered wrongly'), await page.getByTestId('practise-wrong').innerText());
  const marks = await readStore(page, 'marks');
  assert(marks.find((m) => m.id === first.id).wrong === false, 'right answer not taken off the list');
});

await check('Practise the weakest topic plays questions from that topic', async () => {
  await goResults();
  const weak = (await topicRows())[0].split(' ')[0];
  const btn = page.getByTestId('practise-weak');
  assert((await btn.innerText()).includes(TOPIC_NAMES[weak]), `${await btn.innerText()} vs ${weak}`);
  await btn.click();
  const art = page.getByTestId('question');
  await art.waitFor();
  const q = byId.get(await art.getAttribute('data-qid'));
  assert(q.topics.includes(weak), `${q.id} is not in ${weak}`);
  await page.getByRole('button', { name: 'End game' }).click();
  await page.locator('h1', { hasText: 'Results' }).waitFor();
});

await check('team games count toward Topics to revise and show their scores', async () => {
  const before = await readStore(page, 'results');
  await page.goto(base + '#/play');
  await page.getByTestId('mode-team').waitFor();
  await page.selectOption('#f-count', '5');
  await page.getByTestId('mode-team').getByRole('button', { name: 'Start' }).click();
  // Question 2: both teams wrong. The others: right first time.
  const played = [];
  for (let i = 0; i < 5; i++) {
    await page.getByTestId('team-turn').waitFor();
    played.push(byId.get(await page.getByTestId('team-turn').getAttribute('data-qid')));
    if (i === 1) {
      await page.getByTestId('wrong').click();
      await page.getByTestId('wrong').click();
    } else await page.getByTestId('right').click();
    await page.getByTestId('team-next').click();
  }
  const q2 = played[1];
  await page.getByTestId('team-summary').waitFor();
  let r;
  for (let i = 0; i < 20 && !r; i++) {
    r = (await readStore(page, 'results')).find((x) => x.mode === 'team' && !before.some((b) => b.id === x.id));
    if (!r) await page.waitForTimeout(100);
  }
  assert(r, 'team result not saved');
  const total = Object.values(r.topic_scores).reduce((s, x) => s + x.asked, 0);
  const right = Object.values(r.topic_scores).reduce((s, x) => s + x.right, 0);
  assert(total === played.reduce((s, q) => s + q.topics.length, 0), JSON.stringify(r.topic_scores));
  assert(right === total - q2.topics.length, `right ${right} of ${total}`);
  const marks = await readStore(page, 'marks');
  assert(marks.find((m) => m.id === q2.id)?.wrong === true, 'question no team got is not on the wrong list');
  await goResults();
  const text = await page.getByTestId('result').first().innerText();
  assert(text.includes('Team battle') && /Team 1 \d+/.test(text) && /Team 2 \d+/.test(text), text);
});

await check('results can be filtered by name', async () => {
  await page.goto(base + '#/play');
  await page.selectOption('#f-count', '10');
  await page.fill('#practice-name', 'Mwila');
  await page.getByTestId('mode-practice').getByRole('button', { name: 'Start' }).click();
  await playPractice([true, true, true, true, true, true, true, true, true, true]);
  await goResults();
  const all = await page.getByTestId('result').count();
  await page.selectOption('#r-name', 'Chanda');
  const only = await page.getByTestId('result').allInnerTexts();
  assert(only.length === 1 && only[0].includes('Chanda'), `${only}`);
  assert((await page.getByTestId('topics').count()) === 1, 'topics missing for Chanda');
  await page.selectOption('#r-name', 'Mwila');
  assert((await page.getByTestId('result').count()) === 1, 'Mwila filter');
  await page.getByTestId('all-right').waitFor(); // Mwila got everything right
  await page.selectOption('#r-name', '');
  assert((await page.getByTestId('result').count()) === all, 'Everyone');
  await noSideScroll(page);
});

await check('one result can be deleted after a confirmation; Cancel keeps it', async () => {
  const n = await page.getByTestId('result').count();
  const first = page.getByTestId('result').first();
  await first.getByRole('button', { name: 'Delete' }).click();
  await first.getByRole('button', { name: 'Cancel' }).click();
  assert((await page.getByTestId('result').count()) === n, 'cancel deleted');
  await first.getByRole('button', { name: 'Delete' }).click();
  await first.getByRole('button', { name: 'Yes, delete' }).click();
  await page.waitForFunction((n) => document.querySelectorAll('[data-testid="result"]').length === n - 1, n);
  assert((await readStore(page, 'results')).length === n - 1, 'not deleted from storage');
});

await check('all results for a name, then all results, can be deleted after a confirmation', async () => {
  await page.selectOption('#r-name', 'Chanda');
  await page.getByTestId('delete-all').click();
  assert((await page.locator('.confirm').innerText()).includes('Delete the 1 result for Chanda?'), await page.locator('.confirm').innerText());
  await page.getByTestId('confirm-delete-all').click();
  await page.waitForFunction(() => !document.querySelector('option[value="Chanda"]'));
  assert(!(await readStore(page, 'results')).some((r) => r.player_name === 'Chanda'), 'Chanda results left');
  await page.getByTestId('delete-all').click();
  await page.getByTestId('confirm-delete-all').click();
  await page.getByTestId('results-empty').waitFor();
  assert((await readStore(page, 'results')).length === 0, 'results left');
});

await check('no page errors', async () => assert(pageErrors.length === 0, pageErrors.join('; ')));

const failed = finish();
await stop();
process.exit(failed ? 1 : 0);
