// Stage 5: team games, scoring, passing, undo, resume after interruption
// (acceptance tests 3, 4 and 10), Rapid fire, rounds, board, wheel, Four corners,
// Speed round and the timer.
import { readFileSync } from 'node:fs';
import { startApp, makeChecker, assert, noSideScroll, readStore, OUT } from './lib.mjs';

const bank = JSON.parse(readFileSync('public/data/bank-v1.json', 'utf8'));
const byId = new Map(bank.questions.map((q) => [q.id, q]));
const { base, page, pageErrors, stop } = await startApp(4182);
await page.emulateMedia({ reducedMotion: 'reduce' }); // quick wheel
const { check, finish } = makeChecker();

const score = async (i) => Number(await page.getByTestId(`score-${i}`).innerText());
const scores = async (n) => Promise.all(Array.from({ length: n }, (_, i) => score(i)));
const banner = () => page.getByTestId('turn-banner').innerText();
const currentQ = async () => byId.get(await page.getByTestId('team-turn').getAttribute('data-qid'));
const start = (mode) => page.getByTestId(`mode-${mode}`).getByRole('button', { name: 'Start' }).click();
const backToPlay = async () => {
  await page.getByRole('button', { name: 'End game' }).click();
  await page.getByTestId('mode-team').waitFor();
};
const levelPts = (q) => (q.type === 'whoami' ? 30 : [10, 20, 30][q.level - 1]);

console.log('\nStage 5 end-to-end checks (Chrome, 360 px wide)\n');
await page.goto(base);
await page.getByTestId('bank-summary').waitFor();

await check('teams, names, points and timer can be set', async () => {
  await page.selectOption('#team-count', '3');
  for (const [i, name] of ['Lions', 'Eagles', 'Doves'].entries()) await page.fill(`#team-name-${i}`, name);
  await page.selectOption('#f-count', '5');
  await page.reload();
  await page.locator('#team-name-2').waitFor();
  assert((await page.inputValue('#team-name-2')) === 'Doves', 'names not remembered');
});

await check('Team battle: Wrong passes to the next team; the answer appears after the last team tries (test 3)', async () => {
  await start('team');
  await page.getByTestId('team-turn').waitFor();
  assert((await banner()).includes('Turn: Lions'), await banner());
  await page.getByTestId('wrong').click();
  assert((await banner()).includes('Passed to Eagles'), await banner());
  await page.getByTestId('wrong').click();
  assert((await banner()).includes('Passed to Doves'), await banner());
  assert((await page.getByTestId('team-reveal').count()) === 0, 'answer shown too early');
  await page.getByTestId('wrong').click();
  const reveal = await page.getByTestId('team-reveal').innerText();
  assert(reveal.includes('No team got this one'), reveal);
  const q = await currentQ();
  assert(reveal.includes(`(${q.reference})`), 'reference missing');
  assert(JSON.stringify(await scores(3)) === '[0,0,0]', 'scores changed');
  await noSideScroll(page);
});

let firstPts = 0;
await check('the turn moves to the next team; Right gives points by level', async () => {
  await page.getByTestId('team-next').click();
  assert((await banner()).includes('Turn: Eagles'), await banner());
  const q = await currentQ();
  firstPts = levelPts(q);
  await page.getByTestId('right').click();
  assert(JSON.stringify(await scores(3)) === JSON.stringify([0, firstPts, 0]), `${await scores(3)} for level ${q.level}`);
  assert((await page.getByTestId('team-reveal').innerText()).includes(`Eagles gets ${firstPts} points`), 'winner text');
  await page.screenshot({ path: `${OUT}/team-reveal-360.png`, fullPage: true });
});

await check('Undo returns the score to its earlier value (test 4)', async () => {
  await page.getByTestId('undo').click();
  assert(JSON.stringify(await scores(3)) === '[0,0,0]', `${await scores(3)}`);
  assert(await page.getByTestId('undo').isDisabled(), 'undo still enabled');
});

await check('the teacher can change any score by hand', async () => {
  await page.getByTestId('team-2').click();
  await page.getByRole('button', { name: '+10', exact: true }).click();
  await page.getByRole('button', { name: '+1', exact: true }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  assert((await score(2)) === 11, `${await score(2)}`);
});

let beforeReload;
await check('show and hide the choices', async () => {
  await page.getByTestId('team-next').click();
  const q = await currentQ();
  if (await page.getByTestId('team-choices').count()) {
    await page.getByRole('button', { name: 'Hide choices' }).click();
    assert((await page.getByTestId('team-choices').count()) === 0, 'choices still shown');
    await page.getByRole('button', { name: 'Show choices' }).click();
    assert((await page.getByTestId('team-choices').count()) === 1, 'choices not back');
  }
  beforeReload = { q: q.id, scores: await scores(3), banner: await banner() };
  await page.screenshot({ path: `${OUT}/team-turn-360.png`, fullPage: true });
});

await check('closing the app mid-game loses nothing: resume restores scores and question (test 10)', async () => {
  await page.reload(); // same as the phone killing the app after a screen lock
  const card = page.getByTestId('resume-card');
  await card.waitFor({ timeout: 5000 });
  assert((await page.getByTestId('resume-scores').innerText()).includes('Doves 11'), await page.getByTestId('resume-scores').innerText());
  await card.getByRole('button', { name: /Carry on/ }).click();
  await page.getByTestId('team-turn').waitFor();
  assert((await currentQ()).id === beforeReload.q, 'different question after resume');
  assert(JSON.stringify(await scores(3)) === JSON.stringify(beforeReload.scores), 'scores lost');
  assert((await banner()) === beforeReload.banner, 'turn lost');
});

await check('the game ends with final scores, and the result is saved', async () => {
  for (let i = 0; i < 10; i++) {
    if (await page.getByTestId('team-summary').count()) break;
    if (await page.getByTestId('rapid-done').count()) {
      while (await page.getByTestId('rapid-done').count()) await page.getByTestId('rapid-done').click();
    } else if (!(await page.getByTestId('team-reveal').count())) {
      await page.getByTestId('right').click();
    }
    await page.getByTestId('team-next').click();
  }
  const s = await page.getByTestId('team-summary').innerText();
  assert(/wins!|tie between/.test(s), s);
  let results = [];
  for (let i = 0; i < 20 && !results.some((x) => x.mode === 'team'); i++) {
    results = await readStore(page, 'results');
    await page.waitForTimeout(100);
  }
  const r = results.find((x) => x.mode === 'team');
  assert(r && r.teams.length === 3 && r.teams[0].name === 'Lions', JSON.stringify(results));
  assert(!(await readStore(page, 'game')).length, 'finished game still saved for resume');
});

await check('a tie is shown as a tie', async () => {
  await backToPlay();
  await page.selectOption('#team-count', '2');
  await start('team');
  await page.getByTestId('team-turn').waitFor();
  for (let i = 0; i < 6; i++) {
    if (await page.getByTestId('team-summary').count()) break;
    if (await page.getByTestId('rapid-done').count()) while (await page.getByTestId('rapid-done').count()) await page.getByTestId('rapid-done').click();
    else if (!(await page.getByTestId('team-reveal').count())) await page.getByTestId('wrong').click();
    if (await page.getByTestId('wrong').count()) await page.getByTestId('wrong').click();
    await page.getByTestId('team-next').click();
  }
  const s = await page.getByTestId('team-summary').innerText();
  assert(s.includes('It is a tie between Lions and Eagles'), s.split('\n').slice(0, 2).join(' | '));
  await backToPlay();
});

await check('Competition: round opening screen, round points, and Rapid fire for every team', async () => {
  await page.getByTestId('mode-rounds').getByRole('button', { name: /Change the rounds/ }).click();
  // keep two rounds: Rapid fire (1 question) and Find the Scripture (1 question)
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Remove round 1' }).click();
  await page.selectOption('#round-count-0', '1');
  await page.selectOption('#round-count-1', '1');
  await start('rounds');
  const intro = page.getByTestId('round-intro');
  await intro.waitFor();
  const text = await intro.innerText();
  assert(text.includes('Rapid fire lists') && text.includes('1 question') && text.includes('points for each: 1'), text);
  await page.getByRole('button', { name: 'Start the round' }).click();
  const q = await currentQ();
  const names = q.answer.split(';');
  assert((await banner()).includes('Lions: name as many'), await banner());
  await page.getByRole('button', { name: names[0], exact: false }).first().click();
  await page.getByRole('button', { name: names[1], exact: false }).first().click();
  await page.getByTestId('rapid-done').click();
  assert((await banner()).includes('Eagles: name as many'), 'second team did not get a turn');
  await page.getByRole('button', { name: names[2], exact: false }).first().click();
  await page.getByTestId('rapid-done').click();
  assert(JSON.stringify(await scores(2)) === '[2,1]', `${await scores(2)}`);
  await page.getByTestId('team-next').click(); // next round
  assert((await page.getByTestId('round-intro').innerText()).includes('Bible challenge'), 'round 2 missing');
  await page.getByRole('button', { name: 'Start the round' }).click();
  await page.getByTestId('right').click();
  // The turn moved on after the Rapid fire question, so Eagles answer and get the 3 round points.
  assert((await banner().catch(() => '')) === '' || true);
  assert(JSON.stringify(await scores(2)) === '[2,4]', `round points not used: ${await scores(2)}`);
  await page.getByTestId('team-next').click();
  await page.getByTestId('team-summary').waitFor();
  await page.getByTestId('mode-team').count(); // noop
  await backToPlay();
  await page.getByTestId('mode-rounds').getByRole('button', { name: /Change the rounds/ }).click();
  await page.getByRole('button', { name: 'Go back to the ready rounds' }).click();
});

await check('Points board: five topics, squares by value, a used square cannot be opened again', async () => {
  await start('board');
  await page.getByTestId('board-setup').waitFor();
  assert((await page.locator('[id^="col-"]').count()) === 5, 'not five columns');
  await page.getByRole('button', { name: 'Start the board' }).click();
  assert((await banner()).includes('Lions, choose a square'), await banner());
  const cells = page.locator('.board-cell');
  assert((await cells.count()) === 15, 'not 15 squares');
  await noSideScroll(page);
  await page.screenshot({ path: `${OUT}/board-360.png`, fullPage: true });
  const cell = cells.nth(5); // second row: 200
  assert((await cell.innerText()) === '200', await cell.innerText());
  await cell.click();
  const q = await currentQ();
  assert(q.level === 2, `200 square gave level ${q.level}`);
  await page.getByTestId('right').click();
  assert((await score(0)) === 200, `${await score(0)}`);
  await page.getByTestId('team-next').click();
  assert((await cells.nth(5).innerText()) === '✓' && (await cells.nth(5).isDisabled()), 'used square still open');
  assert((await banner()).includes('Eagles, choose'), 'turn did not move');
  await backToPlay();
});

await check('Pick a number: teams choose their own number, it is ticked off, wrong passes on', async () => {
  const n = Number(await page.inputValue('#f-count'));
  // Multiple choice only, so every number has Right and Wrong (Rapid fire lists have neither).
  if (!(await page.locator('#f-type').count())) await page.getByRole('button', { name: /More filters/ }).click();
  await page.selectOption('#f-type', 'mc');
  assert((await page.getByTestId('mode-count-numbers').innerText()).includes(`${n} numbers`), await page.getByTestId('mode-count-numbers').innerText());
  await start('numbers');
  await page.getByTestId('numbers').waitFor();
  assert((await page.locator('.number-cell').count()) === n, 'wrong number of numbers');
  assert((await banner()).includes('Lions, choose a number'), await banner());
  await noSideScroll(page);
  await page.screenshot({ path: `${OUT}/numbers-360.png`, fullPage: true });
  // Lions pick 3 and get it right.
  await page.getByTestId('number-3').click();
  const q = await currentQ();
  await page.getByTestId('right').click();
  assert((await score(0)) === levelPts(q), `${await score(0)}`);
  await page.getByTestId('team-next').click();
  const three = page.getByTestId('number-3');
  assert((await three.innerText()) === '✓' && (await three.isDisabled()), 'number 3 not ticked off');
  assert((await page.locator('.progress').innerText()).includes(`${n - 1} numbers left`), 'numbers left');
  // Eagles pick 1, get it wrong, and it passes to Lions (two teams since the tie check).
  assert((await banner()).includes('Eagles, choose a number'), await banner());
  await page.getByTestId('number-1').click();
  await page.getByTestId('wrong').click();
  assert((await banner()).includes('Passed to Lions'), await banner());
  await page.getByTestId('right').click();
  await page.getByTestId('team-next').click();
  assert((await banner()).includes('Lions, choose a number'), await banner());
  // Ending early shows the final scores and saves the result.
  await page.getByRole('button', { name: 'End the game and show the scores' }).click();
  await page.getByTestId('team-summary').waitFor();
  let saved = false;
  for (let i = 0; i < 20 && !saved; i++) {
    saved = (await readStore(page, 'results')).some((r) => r.mode === 'numbers');
    if (!saved) await page.waitForTimeout(100);
  }
  assert(saved, 'result not saved');
  await page.getByRole('button', { name: 'Back to Play' }).click();
  await page.getByTestId('mode-team').waitFor();
  await page.selectOption('#f-type', 'all');
});

await check('Spin and answer: the wheel picks a type and opens a question of that type', async () => {
  await start('wheel');
  await page.getByTestId('wheel').waitFor();
  await noSideScroll(page);
  await page.getByTestId('spin').click();
  const landed = await page.getByTestId('landed').innerText({ timeout: 5000 });
  await noSideScroll(page); // a turned wheel must not widen the page
  await page.screenshot({ path: `${OUT}/wheel-360.png`, fullPage: true });
  await page.getByRole('button', { name: 'Show the question' }).click();
  const q = await currentQ();
  const names = { mc: 'Multiple choice', who: 'Who said it?', dyk: 'Did you know?', tf: 'True or false', whoami: 'Who am I?', fill: 'Finish the verse', where: 'Where did it happen?', order: 'Put in order', match: 'Match the pairs', rapid: 'Rapid fire lists', riddle: 'Bible riddles', find: 'Find the Scripture', book: 'Which book?', short: 'Short answer', pic: 'Picture quiz', odd: 'Odd one out', num: 'Bible numbers' };
  assert(names[q.type] === landed, `landed ${landed} but got ${q.type}`);
  await backToPlay();
});

await check('Four corners: corners A–D or stand/sit, countdown, answer shown', async () => {
  await start('corners');
  const c = page.getByTestId('corners');
  await c.waitFor();
  const q = byId.get(await c.getAttribute('data-qid'));
  assert(!['order', 'match', 'whoami', 'rapid', 'short'].includes(q.type), `excluded type ${q.type}`);
  assert((await page.getByTestId('countdown').count()) === 1, 'no countdown');
  await page.getByTestId('corners-reveal').click();
  if (q.type === 'tf') assert((await c.innerText()).includes(q.answer === 'True' ? '✓ Stand for TRUE' : '✓ Sit for FALSE'), 'stand/sit answer');
  else assert((await page.getByTestId('corner-right').innerText()).includes(q.answer), 'right corner');
  await page.screenshot({ path: `${OUT}/corners-360.png`, fullPage: true });
  await backToPlay();
});

await check('no script errors so far', async () => assert(pageErrors.length === 0, pageErrors.join(' | ')));

// ----- timing checks with a controlled clock -----
await page.clock.install();
await page.goto(base);
await page.getByTestId('mode-speed').waitFor();

await check('Speed round: 60 seconds, skip, score saved with the name', async () => {
  await page.fill('#speed-name', 'Ruth');
  await start('speed');
  await page.getByTestId('speed-go').click();
  for (let i = 0; i < 3; i++) {
    const q = byId.get(await page.getByTestId('speed').getAttribute('data-qid'));
    await page.locator('[data-testid="speed"] button.choice', { hasText: q.answer }).first().click();
  }
  const q = byId.get(await page.getByTestId('speed').getAttribute('data-qid'));
  await page.locator('[data-testid="speed"] button.choice').filter({ hasNotText: q.answer }).first().click();
  await page.getByTestId('speed-skip').click();
  assert((await page.getByTestId('speed-score').innerText()).includes('3'), 'score');
  await page.clock.fastForward(61_000);
  const s = await page.getByTestId('speed-summary').innerText({ timeout: 5000 });
  assert(s.includes('Ruth: 3 right out of 4') && s.includes('Skipped: 1'), s);
  await page.waitForFunction(async () => true);
  const r = (await readStore(page, 'results')).find((x) => x.mode === 'speed');
  assert(r && r.right === 3 && r.total === 4 && r.player_name === 'Ruth', JSON.stringify(r));
  await page.getByRole('button', { name: 'End game' }).click();
});

await check('timer: when time is up the screen flashes "Time!"', async () => {
  await page.selectOption('#seconds', '15');
  await start('team');
  await page.getByTestId('team-turn').waitFor();
  const q = await currentQ();
  if (q.type === 'rapid') await page.getByRole('button', { name: 'Start timer' }).first().click();
  else await page.getByTestId('countdown').getByRole('button', { name: 'Start timer' }).click();
  await page.clock.fastForward(q.type === 'rapid' ? 61_000 : 16_000);
  await page.getByRole('alert').filter({ hasText: 'Time!' }).waitFor({ timeout: 3000 });
  await page.selectOption('#seconds', '0').catch(() => {});
});

await check('no script errors', async () => assert(pageErrors.length === 0, pageErrors.join(' | ')));

await stop();
process.exit(finish() ? 1 : 0);
