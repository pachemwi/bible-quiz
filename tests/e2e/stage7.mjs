// Stage 7: Homework for a week, WhatsApp quiz and Printed quiz (spec 5.9–5.12),
// acceptance test 8 checked on three quizzes of 20 questions each.
import { readFileSync, writeFileSync } from 'node:fs';
import { startApp, makeChecker, assert, noSideScroll, readStore, OUT } from './lib.mjs';

const bank = JSON.parse(readFileSync('public/data/bank-v1.json', 'utf8'));
const byId = new Map(bank.questions.map((q) => [q.id, q]));
const { base, context, page, pageErrors, stop } = await startApp(4184);
await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
const { check, finish } = makeChecker();

const make = async (kind) => {
  await page.goto(base + '#/play');
  await page.getByTestId(`mode-${kind}`).getByRole('button', { name: 'Make it' }).click();
  await page.getByTestId('out-count').waitFor();
};
const strip = (s) => s.replace(/[*_~]/g, '');

// Splits WhatsApp question text into { n: { choices: {A: text} } } and checks the key against it.
function lettersAgree(questions, answers) {
  const blocks = questions.split('\n\n').slice(1);
  const byN = new Map();
  for (const b of blocks) {
    const n = Number(b.match(/^\*(\d+)\.\*/)?.[1]);
    const choices = {};
    for (const line of b.split('\n').slice(1)) {
      const m = line.match(/^ {3}([A-Z])\. (.*)$/);
      if (m) choices[m[1]] = m[2];
    }
    byN.set(n, choices);
  }
  let checked = 0;
  for (const line of answers.split('\n').slice(1)) {
    const m = line.match(/^\*(\d+)\.\* ([A-D])\. (.*) \(([^()]*)\)$/);
    if (!m) continue; // True or false, order, match, short and rapid answers are not single letters
    const [, n, letter, text] = m;
    assert(byN.get(Number(n))?.[letter] === text, `question ${n}: key says ${letter}. ${text}, sheet has ${byN.get(Number(n))?.[letter]}`);
    checked++;
  }
  return { count: byN.size, checked };
}

console.log('\nStage 7 end-to-end checks (Chrome, 360 px wide)\n');
await page.goto(base);
await page.getByTestId('bank-summary').waitFor();

await check('the Play screen offers Homework, WhatsApp quiz and Printed quiz', async () => {
  await page.selectOption('#f-count', '20');
  for (const kind of ['homework', 'whatsapp', 'print']) await page.getByTestId(`mode-${kind}`).waitFor();
  assert((await page.getByTestId('mode-count-whatsapp').innerText()) === '20 questions', await page.getByTestId('mode-count-whatsapp').innerText());
  assert((await page.getByTestId('mode-count-homework').innerText()) === '7 questions', await page.getByTestId('mode-count-homework').innerText());
});

await check('WhatsApp quiz: bold title, numbered questions, lettered choices, answers separate', async () => {
  await make('whatsapp');
  assert((await page.getByTestId('out-count').innerText()) === '20 questions', 'count');
  const q = await page.getByTestId('out-questions').innerText();
  const a = await page.getByTestId('out-answers').innerText();
  assert(q.startsWith('*Bible quiz*'), q.slice(0, 30));
  for (let n = 1; n <= 20; n++) assert(q.includes(`*${n}.* `), `question ${n} missing`);
  assert(/\n {3}A\. /.test(q) && /\n {3}B\. /.test(q), 'no lettered choices');
  assert(a.startsWith('*Bible quiz – answers*'), a.slice(0, 30));
  assert(!q.includes('– answers'), 'answers in the questions text');
  await noSideScroll(page);
  await page.screenshot({ path: `${OUT}/whatsapp-360.png`, fullPage: true });
});

await check('acceptance test 8 (WhatsApp): letters in the key match the choices, on three quizzes of 20', async () => {
  for (let quiz = 0; quiz < 3; quiz++) {
    if (quiz) await page.getByRole('button', { name: 'Choose new questions' }).click();
    const q = await page.getByTestId('out-questions').innerText();
    const a = await page.getByTestId('out-answers').innerText();
    const { count, checked } = lettersAgree(q, a);
    assert(count === 20, `quiz ${quiz + 1} has ${count} questions`);
    assert(checked >= 8, `only ${checked} lettered answers checked`);
  }
});

await check('the title can be changed, and the copy buttons copy exactly the shown text', async () => {
  await page.fill('#out-title', 'Sunday 4 January');
  const q = await page.getByTestId('out-questions').innerText();
  assert(q.startsWith('*Sunday 4 January*'), q.slice(0, 30));
  await page.getByTestId('out-questions-copy').click();
  await page.getByText('Copied.').waitFor();
  const clip = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n'); // Windows clipboard uses CRLF
  const at = [...q].findIndex((ch, i) => ch !== clip[i]);
  assert(clip.trim() === q.trim(), `clipboard differs at ${at}: ${JSON.stringify(q.slice(at - 10, at + 10))} vs ${JSON.stringify(clip.slice(at - 10, at + 10))}`);
  await page.getByTestId('out-answers-copy').click();
  const clip2 = await page.evaluate(() => navigator.clipboard.readText());
  assert(clip2.startsWith('*Sunday 4 January – answers*'), clip2.slice(0, 40));
});

await check('copied questions are marked as asked', async () => {
  let asked = 0;
  for (let i = 0; i < 20 && asked < 20; i++) {
    asked = (await readStore(page, 'marks')).filter((m) => m.askedAt).length;
    if (asked < 20) await page.waitForTimeout(100);
  }
  assert(asked === 20, `${asked} marked`);
});

await check('Homework for a week: seven days, the passage to read before each question, answers separate', async () => {
  await make('homework');
  await page.selectOption('#hw-per-day', '2');
  assert((await page.getByTestId('out-count').innerText()) === '14 questions', await page.getByTestId('out-count').innerText());
  const text = await page.getByTestId('out-questions').innerText();
  const answers = await page.getByTestId('out-answers').innerText();
  for (let d = 1; d <= 7; d++) {
    assert(text.includes(`*Day ${d}*`), `day ${d} missing`);
    assert(answers.includes(`*Day ${d}*`), `day ${d} answers missing`);
  }
  assert((text.match(/^Read: /gm) ?? []).length === 14, 'not one passage per question');
  assert(/Read: [^\n]+\n\*1\.\* /.test(text), 'passage is not just before the question');
  await page.getByRole('button', { name: 'Copy the homework' }).waitFor();
  await noSideScroll(page);
});

await check('Printed quiz: name and date spaces, numbered questions, no Picture quiz, key on its own page', async () => {
  await make('print');
  const sheet = page.getByTestId('print-sheet');
  await sheet.waitFor();
  const text = await sheet.innerText();
  assert(text.includes('Name:') && text.includes('Date:'), 'name/date spaces missing');
  const ids = await sheet.locator('.sheet-item').evaluateAll((els) => els.map((e) => e.dataset.qid));
  assert(ids.length === 20, `${ids.length} questions`);
  assert(!ids.some((id) => byId.get(id).type === 'pic'), 'picture question printed');
  assert((await page.getByTestId('answer-key').locator('li').count()) === 20, 'key length');
  const clipped = await page.locator('.paper').evaluateAll((els) => els.filter((e) => e.scrollHeight > e.offsetHeight + 1).length);
  assert(clipped === 0, 'the preview is cut off');
  await noSideScroll(page);
  await page.screenshot({ path: `${OUT}/print-360.png`, fullPage: true });
});

await check('acceptance test 8 (printed): every lettered answer in the key matches the sheet, three quizzes', async () => {
  for (let quiz = 0; quiz < 3; quiz++) {
    if (quiz) await page.getByRole('button', { name: 'Choose new questions' }).click();
    const items = await page.locator('.sheet-item').evaluateAll((els) =>
      els.map((e) => ({ id: e.dataset.qid, choices: [...e.querySelectorAll('.sheet-choices li')].map((li) => li.textContent) })),
    );
    const key = await page.getByTestId('answer-key').locator('li').allInnerTexts();
    let checked = 0;
    items.forEach((it, i) => {
      const q = byId.get(it.id);
      const m = key[i].match(/^(\d+)\. ([A-D])\. /);
      if (!m || q.type === 'order') return;
      assert(Number(m[1]) === i + 1, 'key numbering');
      assert(it.choices.includes(`${m[2]}. ${q.answer}`), `${q.id}: key ${m[2]} but sheet ${it.choices.join(' | ')}`);
      checked++;
    });
    assert(checked >= 8, `only ${checked} checked`);
  }
});

await check('print layout: only the sheet prints, the answer key starts a new page, PDF has 2+ pages', async () => {
  await page.emulateMedia({ media: 'print' });
  assert(!(await page.locator('.tabbar').isVisible()), 'tab bar prints');
  assert(!(await page.getByTestId('print').isVisible()), 'print button prints');
  const brk = await page.getByTestId('answer-key').evaluate((e) => getComputedStyle(e).breakBefore);
  assert(brk === 'page', `break-before is ${brk}`);
  await page.emulateMedia({ media: 'screen' });
  const pdf = await page.pdf({ format: 'A4' });
  writeFileSync(`${OUT}/printed-quiz.pdf`, pdf);
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  assert(pages >= 2, `${pages} pages`);
});

await check('Back to Play returns to the Play screen', async () => {
  await page.getByRole('button', { name: /Back to Play/ }).click();
  await page.getByTestId('mode-print').waitFor();
});

await check('no page errors', async () => assert(pageErrors.length === 0, pageErrors.join('; ')));

const failed = finish();
await stop();
process.exit(failed ? 1 : 0);
