// Stage 8: Settings, accessibility, larger text, colours, performance and privacy
// (spec 11.6, 15.2–15.4, 16; acceptance test 12).
import { readFileSync } from 'node:fs';
import { startApp, makeChecker, assert, noSideScroll, readStore, OUT } from './lib.mjs';

const AXE = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const { base, page, context, pageErrors, stop } = await startApp(4186);
const { check, finish } = makeChecker();

// Privacy: record every request; all must stay on the app's own address.
const outside = new Set();
page.on('request', (r) => {
  const u = new URL(r.url());
  if (!['localhost', '127.0.0.1'].includes(u.hostname) && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob')) outside.add(u.origin);
});

const go = async (hash, ready) => {
  await page.goto(base + hash);
  await (typeof ready === 'string' ? page.locator(ready).first() : ready()).waitFor();
};
const SCREENS = [
  ['Play', '#/play', '[data-testid="mode-practice"]'],
  ['Bank', '#/bank', '[data-testid="bank-list"]'],
  ['Add', '#/add', '#q-type, form'],
  ['Results', '#/results', 'h1'],
  ['Settings', '#/settings', '[data-testid="settings-privacy"]'],
  ['Homework', '#/output/homework', '[data-testid="out-questions"]'],
  ['WhatsApp', '#/output/whatsapp', '[data-testid="out-questions"]'],
  ['Printed quiz', '#/output/print', '[data-testid="print-sheet"]'],
  ['Help', '#/help', '[data-testid="help"]'],
];
const startGame = async (mode) => {
  await go('#/play', '[data-testid="mode-practice"]');
  await page.getByTestId(`mode-${mode}`).getByRole('button', { name: 'Start' }).click();
};
const GAMES = [
  ['Practice', 'practice', '[data-testid="question"]'],
  ['Team battle', 'team', '[data-testid="team-turn"]'],
  ['Pick a number', 'numbers', '[data-testid="numbers"]'],
  ['Four corners', 'corners', 'main'],
];

async function axe(name) {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ content: AXE });
  const res = await page.evaluate(async () => {
    const r = await window.axe.run(document, { resultTypes: ['violations'] });
    return r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`);
  });
  assert(res.length === 0, `${name}: ${res.join(' | ')}`);
}

// Every visible control must be at least 44 px high (spec 15.4).
async function tapTargets(name) {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, select, input[type="text"], input[type="number"], textarea, a[href], label.radio, label.check')]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('.sr-only, [hidden]');
      })
      .filter((el) => el.getBoundingClientRect().height < 43.5)
      .map((el) => `${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(' ')[0] : ''} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 25)}" ${Math.round(el.getBoundingClientRect().height)}px`),
  );
  assert(small.length === 0, `${name}: ${[...new Set(small)].slice(0, 6).join(' | ')}`);
}

console.log('\nStage 8 end-to-end checks (Chrome, 360 px wide)\n');
await page.goto(base);
await page.getByTestId('bank-summary').waitFor();

await check('Settings has games, question choices, translation, text and colours, backup, clean-up, privacy', async () => {
  await go('#/settings', '[data-testid="settings-privacy"]');
  for (const id of ['settings-games', 'settings-defaults', 'settings-look', 'settings-clean', 'settings-privacy']) await page.getByTestId(id).waitFor();
  const text = await page.locator('main').innerText();
  for (const s of ['World English Bible', 'NKJV', 'Back up now', 'No advertising and no tracking', 'first names only']) assert(text.includes(s), `missing "${s}"`);
});

await check('points and timer in Settings and on the Teams card stay in step', async () => {
  await page.selectOption('#s-points-mode', 'one');
  await page.selectOption('#s-seconds', '30');
  await go('#/play', '#points-mode');
  assert((await page.inputValue('#points-mode')) === 'one', 'points not in step');
  assert((await page.inputValue('#seconds')) === '30', 'timer not in step');
  await page.selectOption('#seconds', '0');
  await page.selectOption('#points-mode', 'level');
  await go('#/settings', '#s-seconds');
  assert((await page.inputValue('#s-seconds')) === '0' && (await page.inputValue('#s-points-mode')) === 'level', 'Settings not in step');
});

await check('default age group and number of questions are used on the Play screen', async () => {
  await page.selectOption('#s-age', '7-9');
  await page.selectOption('#s-count', '15');
  await go('#/play', '#f-count');
  if (!(await page.locator('#f-age').count())) await page.getByRole('button', { name: /More filters/ }).click();
  assert((await page.inputValue('#f-count')) === '15', 'count');
  assert((await page.inputValue('#f-age')) === '7-9', 'age');
  await page.selectOption('#f-age', 'any');
  await page.selectOption('#f-count', '10');
});

await check('Extra large text makes all text bigger, is kept after closing, and nothing scrolls sideways', async () => {
  await go('#/settings', '[data-testid="settings-look"]');
  const before = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
  await page.getByLabel('Extra large').check();
  await page.waitForFunction(() => document.documentElement.dataset.size === 'xlarge');
  const after = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
  assert(after >= before * 1.2, `${before} → ${after}`);
  await page.reload();
  assert((await page.evaluate(() => document.documentElement.dataset.size)) === 'xlarge', 'not kept');
  for (const [name, hash, ready] of SCREENS) {
    await go(hash, ready);
    await noSideScroll(page).catch((e) => { throw new Error(`${name}: ${e.message}`); });
  }
  await startGame('team');
  await page.getByTestId('team-turn').waitFor();
  await noSideScroll(page);
  await page.screenshot({ path: `${OUT}/xlarge-team-360.png` });
  await page.getByRole('button', { name: 'End game' }).click();
  await go('#/settings', '[data-testid="settings-look"]');
  await page.getByLabel('Normal').check();
});

await check('colours: Dark and Light override the phone, and "Same as the phone" follows it', async () => {
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const theme = (v) => page.waitForFunction((v) => (document.documentElement.dataset.theme ?? 'auto') === v, v);
  await page.emulateMedia({ colorScheme: 'light' });
  const light = await bg();
  await page.getByLabel('Dark', { exact: true }).check();
  await theme('dark');
  const dark = await bg();
  assert(dark !== light, 'Dark did not change colours');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.getByLabel(/^Light/).check();
  await theme('light');
  assert((await bg()) === light, 'Light did not override a dark phone');
  await page.getByLabel('Same as the phone').check();
  await theme('auto');
  assert((await bg()) === dark, 'did not follow the dark phone');
  await page.emulateMedia({ colorScheme: 'light' });
  assert((await bg()) === light, 'did not follow the light phone');
});

await check('Start fresh asks first, then marks every question as not asked', async () => {
  await startGame('flash'); // flash cards mark the card shown as asked
  for (let i = 0; i < 30 && !(await readStore(page, 'marks')).some((m) => m.askedAt); i++) await page.waitForTimeout(100);
  await page.getByRole('button', { name: 'End game' }).click();
  await go('#/settings', '[data-testid="start-fresh"]');
  assert(!(await page.getByTestId('start-fresh').isDisabled()), 'nothing asked');
  await page.getByTestId('start-fresh').click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  assert((await readStore(page, 'marks')).some((m) => m.askedAt), 'cancel cleared');
  await page.getByTestId('start-fresh').click();
  await page.getByRole('button', { name: 'Yes, start fresh' }).click();
  await page.getByText('Every question is new again.').waitFor();
  assert(!(await readStore(page, 'marks')).some((m) => m.askedAt), 'still asked');
});

await check('Delete all results asks first, then clears results and the wrong answers list', async () => {
  await page.evaluate(async () => {
    const db = await new Promise((res) => { const r = indexedDB.open('bible-quiz'); r.onsuccess = () => res(r.result); });
    await new Promise((res) => {
      const tx = db.transaction(['results', 'marks'], 'readwrite');
      tx.objectStore('results').put({ id: 'R-test', played_at: Date.now(), mode: 'practice', right: 1, total: 2, updatedAt: Date.now() });
      tx.objectStore('marks').put({ id: 'QB0001', wrong: true, updatedAt: Date.now() });
      tx.oncomplete = res;
    });
    db.close();
  });
  await page.reload();
  await page.getByTestId('delete-results').waitFor();
  await page.getByTestId('delete-results').click();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await page.getByText('All results are deleted.').waitFor();
  assert((await readStore(page, 'results')).length === 0, 'results left');
  assert(!(await readStore(page, 'marks')).some((m) => m.wrong), 'wrong list not emptied');
});

await check('no serious accessibility problems on any screen, light and dark (axe)', async () => {
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const [name, hash, ready] of SCREENS) {
      await go(hash, ready);
      await axe(`${name} (${scheme})`);
    }
    for (const [name, mode, ready] of GAMES) {
      await startGame(mode);
      await page.locator(ready).first().waitFor();
      await axe(`${name} (${scheme})`);
      await page.getByRole('button', { name: 'End game' }).click();
    }
  }
  await page.emulateMedia({ colorScheme: 'light' });
});

await check('every button and field is at least 44 px high, on every screen', async () => {
  for (const [name, hash, ready] of SCREENS) {
    await go(hash, ready);
    if (name === 'Play') await page.getByRole('button', { name: /More filters/ }).click().catch(() => {});
    await tapTargets(name);
  }
  for (const [name, mode, ready] of GAMES) {
    await startGame(mode);
    await page.locator(ready).first().waitFor();
    await tapTargets(name);
    await page.getByRole('button', { name: 'End game' }).click();
  }
});

await check('no screen scrolls sideways at 360 px (acceptance test 12)', async () => {
  for (const [name, hash, ready] of SCREENS) {
    await go(hash, ready);
    await noSideScroll(page).catch((e) => { throw new Error(`${name}: ${e.message}`); });
  }
});

const timings = {};
await check('speed on a slow phone (CPU slowed 6×): opens and filters update without a noticeable wait', async () => {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const t0 = Date.now();
  await page.goto(base + '#/play');
  await page.getByTestId('bank-summary').waitFor();
  timings.open = Date.now() - t0;
  if (!(await page.locator('#f-topic').count())) await page.getByRole('button', { name: /More filters/ }).click();
  const before = await page.getByTestId('match-count').innerText();
  const t1 = Date.now();
  await page.selectOption('#f-topic', 'mi');
  await page.waitForFunction((b) => document.querySelector('[data-testid="match-count"]').textContent !== b, before);
  timings.filter = Date.now() - t1;
  const t2 = Date.now();
  await page.goto(base + '#/bank');
  await page.getByTestId('bank-list').waitFor();
  timings.bank = Date.now() - t2;
  await page.selectOption('#f-topic', 'all').catch(() => {});
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`      open ${timings.open} ms · filter ${timings.filter} ms · bank ${timings.bank} ms`);
  assert(timings.open < 3000, `opening took ${timings.open} ms`);
  assert(timings.filter < 700, `filter took ${timings.filter} ms`);
});

await check('privacy: the app never contacts any other website (no tracking, no adverts)', async () => {
  assert(outside.size === 0, [...outside].join(', '));
});

await check('no page errors', async () => assert(pageErrors.length === 0, pageErrors.join('; ')));

const failed = finish();
await stop();
process.exit(failed ? 1 : 0);
