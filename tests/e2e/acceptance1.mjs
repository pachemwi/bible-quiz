// Acceptance test 1 (spec 19): install the app, turn off the internet, restart, and
// run every way of playing from start to finish. Also the take-home outputs, Help
// and Read the verse, all with no internet.
import { startApp, makeChecker, assert, readStore } from './lib.mjs';

const { base, context, page, pageErrors, stop } = await startApp(4187);
await page.emulateMedia({ reducedMotion: 'reduce' }); // quick wheel
const { check, finish } = makeChecker();

const play = async () => {
  await page.goto(base + '#/play');
  await page.getByTestId('mode-practice').waitFor();
};
const start = (mode) => page.getByTestId(`mode-${mode}`).getByRole('button', { name: 'Start' }).click();
const has = async (sel) => (await page.locator(sel).count()) > 0;
const results = async (mode) => (await readStore(page, 'results')).filter((r) => r.mode === mode).length;

// One team turn: tick a name for Rapid fire, otherwise ✓ Right; then go on.
async function teamTurn() {
  await page.getByTestId('team-turn').waitFor();
  if (await has('[data-testid="rapid"]')) {
    while (!(await has('[data-testid="team-reveal"]'))) {
      const box = page.locator('[data-testid="rapid"] input[type="checkbox"]').first();
      if (await box.count()) await box.check();
      await page.getByTestId('rapid-done').click();
    }
  } else {
    await page.getByTestId('right').click();
  }
  await page.getByTestId('team-next').click();
}

// Play team turns until the final scores show.
async function untilSummary(onIdle) {
  for (let i = 0; i < 80; i++) {
    if (await has('[data-testid="team-summary"]')) return;
    if (await has('[data-testid="team-turn"]')) await teamTurn();
    else await onIdle();
  }
  throw new Error('the game did not finish');
}

console.log('\nAcceptance test 1: every way of playing with no internet (Chrome, 360 px wide)\n');

await check('installed: the app is saved for use without internet', async () => {
  await page.goto(base);
  await page.getByTestId('bank-summary').waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // the saved copy takes over from the next opening
  await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 30000 });
});

await check('internet off and app restarted: all 504 questions are there', async () => {
  await context.setOffline(true);
  await page.reload();
  const text = await page.getByTestId('bank-summary').innerText();
  assert(text.includes('504'), text);
  assert(await page.evaluate(() => !navigator.onLine), 'still online');
  await page.selectOption('#f-count', '5');
  // Practice and Flash cards use multiple choice here; every question type is played in stage3.mjs.
  if (!(await has('#f-type'))) await page.getByRole('button', { name: /More filters/ }).click();
  await page.selectOption('#f-type', 'mc');
});

await check('Practice, start to finish, with Read the verse', async () => {
  await start('practice');
  for (let i = 0; i < 5; i++) {
    const art = page.getByTestId('question');
    await art.waitFor();
    if (i === 0) {
      // Short answer, order and match need their own steps; the first choice button is enough for the rest.
    }
    if (await has('button:has-text("Show the model answer")')) {
      await page.getByRole('button', { name: 'Show the model answer' }).click();
      await page.getByRole('button', { name: /Yes, I was right/ }).click();
    } else if (await has('button:has-text("Check my answer")')) {
      const choices = art.locator('button.choice');
      const n = await choices.count();
      for (let k = 0; k < n; k++) if (await choices.nth(k).isEnabled()) await choices.nth(k).click();
      await page.getByRole('button', { name: 'Check my answer' }).click();
    } else {
      await art.locator('button.choice').first().click();
    }
    await page.getByTestId('feedback').waitFor();
    if (i === 0) {
      await page.getByRole('button', { name: 'Read the verse' }).click();
      await page.getByTestId('verse-sheet').waitFor();
      assert((await page.getByTestId('verse-sheet').innerText()).length > 40, 'verse empty');
      await page.getByRole('button', { name: 'Close' }).click();
    }
    await page.getByTestId('next').click();
  }
  await page.getByTestId('practice-summary').waitFor();
  assert((await results('practice')) === 1, 'result not saved');
});

await check('Flash cards, start to finish', async () => {
  await play();
  await start('flash');
  for (let i = 0; i < 5; i++) {
    await page.getByTestId('flashcard').waitFor();
    await page.getByRole('button', { name: 'Show the answer' }).click();
    if (i < 4) await page.getByRole('button', { name: /^Next/ }).click();
  }
  await page.getByText('That was the last card.').waitFor();
  await page.getByRole('button', { name: 'Back to Play' }).click();
  await page.getByTestId('mode-practice').waitFor();
  await page.selectOption('#f-type', 'all'); // the team games use every type
});

await check('Team battle, start to finish', async () => {
  await play();
  await start('team');
  await untilSummary(async () => {});
  assert((await results('team')) === 1, 'result not saved');
});

await check('Competition in rounds, all six rounds to the final scores', async () => {
  await play();
  await start('rounds');
  await untilSummary(() => page.getByRole('button', { name: 'Start the round' }).click());
  assert((await results('rounds')) === 1, 'result not saved');
});

await check('Points board, every square to the final scores', async () => {
  await play();
  await start('board');
  await page.getByRole('button', { name: 'Start the board' }).click();
  await untilSummary(() => page.locator('.board-cell:not([disabled])').first().click());
  assert((await results('board')) === 1, 'result not saved');
});

await check('Pick a number, every number to the final scores', async () => {
  await play();
  await start('numbers');
  await untilSummary(() => page.locator('.number-cell:not([disabled])').first().click());
  assert((await results('numbers')) === 1, 'result not saved');
});

await check('Spin and answer, start to finish', async () => {
  await play();
  await start('wheel');
  await untilSummary(async () => {
    if (await has('button:has-text("Show the question")')) await page.getByRole('button', { name: 'Show the question' }).click();
    else if (await page.getByTestId('spin').isEnabled()) await page.getByTestId('spin').click();
    else await page.waitForTimeout(200); // still turning
  });
  assert((await results('wheel')) === 1, 'result not saved');
});

await check('Four corners, start to finish', async () => {
  await play();
  await start('corners');
  for (let i = 0; i < 5; i++) {
    await page.getByTestId('corners-reveal').click();
    await page.getByTestId('corners-next').click();
  }
  await page.getByTestId('mode-practice').waitFor();
});

await check('Speed round, the whole minute, score saved', async () => {
  await play();
  await page.fill('#speed-name', 'Grace');
  await start('speed');
  await page.getByTestId('speed-go').click();
  const startAt = Date.now();
  while (!(await has('[data-testid="speed-summary"]'))) {
    if (Date.now() - startAt > 70000) throw new Error('the minute never ended');
    if (await has('[data-testid="speed"] button.choice')) await page.locator('[data-testid="speed"] button.choice').first().click().catch(() => {});
    await page.waitForTimeout(400);
  }
  for (let i = 0; i < 20 && (await results('speed')) === 0; i++) await page.waitForTimeout(100);
  assert((await results('speed')) === 1, 'result not saved');
});

await check('Homework, WhatsApp quiz and Printed quiz', async () => {
  for (const [kind, ready] of [['homework', 'out-questions'], ['whatsapp', 'out-questions'], ['print', 'print-sheet']]) {
    await page.goto(base + `#/output/${kind}`);
    await page.getByTestId(ready).waitFor();
  }
});

await check('Results and Help', async () => {
  await page.goto(base + '#/results');
  await page.getByTestId('topics').waitFor();
  await page.goto(base + '#/settings');
  await page.getByTestId('open-help').click();
  await page.getByTestId('help').waitFor();
  assert((await page.locator('.help-section').count()) >= 8, 'help sections');
});

await check('still no internet, and no page errors', async () => {
  assert(await page.evaluate(() => !navigator.onLine), 'went online');
  assert(pageErrors.length === 0, pageErrors.join('; '));
});

const failed = finish();
await context.setOffline(false);
await stop();
process.exit(failed ? 1 : 0);
