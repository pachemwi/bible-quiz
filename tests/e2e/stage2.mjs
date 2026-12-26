// End-to-end checks in a real Chrome browser, against the production build.
// Usage: npm run test:e2e   (builds first, serves dist/, runs every check)
//
// Uses the Chrome already installed on this computer (no browser download).
import { chromium } from 'playwright-core';
import { killPort } from './lib.mjs';
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 4179;
const BASE = `http://localhost:${PORT}/`;
const OUT = 'tests/e2e/out';
mkdirSync(OUT, { recursive: true });

let passed = 0;
const failures = [];
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`  ✗ ${name}\n      ${String(e?.message ?? e).split('\n')[0]}`);
  }
}
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

// ---------- start the preview server ----------
const server = spawn(`npx vite preview --port ${PORT} --strictPort`, {
  stdio: 'ignore',
  shell: process.platform === 'win32',
});
for (let i = 0; i < 40; i++) {
  try {
    if ((await fetch(BASE)).ok) break;
  } catch {}
  await sleep(250);
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
// A phone-sized screen, 360 px wide (spec 15.2).
const context = await browser.newContext({ viewport: { width: 360, height: 740 }, acceptDownloads: true });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));

const summary = () => page.getByTestId('bank-summary').innerText();
const noSideScroll = async () => {
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(w <= 360, `page is ${w}px wide`);
};

// Write records straight into the app's IndexedDB, as if the teacher had made them.
async function seed(rows) {
  await page.evaluate(async (rows) => {
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('bible-quiz');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const stores = Object.keys(rows);
    await new Promise((res, rej) => {
      const tx = db.transaction(stores, 'readwrite');
      for (const s of stores) for (const row of rows[s]) tx.objectStore(s).put(row);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, rows);
}

async function readStore(store) {
  return page.evaluate(async (store) => {
    const db = await new Promise((res) => {
      const r = indexedDB.open('bible-quiz');
      r.onsuccess = () => res(r.result);
    });
    const all = await new Promise((res) => {
      const q = db.transaction(store).objectStore(store).getAll();
      q.onsuccess = () => res(q.result);
    });
    db.close();
    return all;
  }, store);
}

// Delete the whole database from a page that does not hold it open.
async function clearAppData() {
  await page.goto(BASE + 'manifest.webmanifest');
  await page.evaluate(
    () =>
      new Promise((res, rej) => {
        const r = indexedDB.deleteDatabase('bible-quiz');
        r.onsuccess = res;
        r.onerror = () => rej(r.error);
        r.onblocked = () => rej(new Error('delete blocked'));
      }),
  );
}

const now = Date.now();
const DAY = 86400000;
const ownQ = (id, updatedAt, question) => ({
  id, type: 'mc', question, answer: 'Ten', wrong: ['Seven', 'Five', 'Twelve'],
  reference: 'Exodus 20:1', explanation: '', level: 1, min_age: 7, topics: ['gk'],
  source: 'own', book: 'Exodus', testament: 'OT', section: 'law', updatedAt,
});

console.log('\nStage 2 end-to-end checks (Chrome, 360 px wide)\n');

await check('app opens and loads all 504 questions', async () => {
  await page.goto(BASE);
  await page.getByTestId('bank-summary').waitFor();
  assert((await summary()).includes('504 questions'), await summary());
});

await check('offline: service worker takes control', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  assert(controlled, 'page is not controlled by the service worker');
});

await check('offline: app reopens with no internet and still has 504 questions', async () => {
  await context.setOffline(true);
  await page.reload();
  await page.getByTestId('bank-summary').waitFor({ timeout: 5000 });
  assert((await summary()).includes('504 questions'), await summary());
  await page.goto(BASE + '#/settings');
  await page.getByRole('heading', { name: 'Settings' }).waitFor({ timeout: 5000 });
  await context.setOffline(false);
});

await check('tab bar moves between all five screens, with no sideways scrolling', async () => {
  await page.goto(BASE + '#/play');
  for (const [tab, heading] of [['Bank', 'Bank'], ['Add', 'Add'], ['Results', 'Results'], ['Settings', 'Settings'], ['Play', 'Know Your Bible']]) {
    await page.getByRole('link', { name: tab }).click();
    await page.getByRole('heading', { level: 1, name: heading }).waitFor({ timeout: 3000 });
    await noSideScroll();
  }
});

await check('phone Back button returns to the previous screen', async () => {
  await page.getByRole('link', { name: 'Results' }).click();
  await page.goBack();
  await page.getByRole('heading', { level: 1, name: 'Know Your Bible' }).waitFor({ timeout: 3000 });
});

await check('game screen is full screen with End game in view and no tab bar', async () => {
  await page.getByTestId('mode-practice').getByRole('button', { name: 'Start' }).click();
  const end = page.getByRole('button', { name: 'End game' });
  await end.waitFor();
  assert(await end.isVisible(), 'End game not visible');
  assert((await page.locator('.tabbar').count()) === 0, 'tab bar shown during game');
  await noSideScroll();
  await end.click();
  await page.getByRole('heading', { level: 1, name: 'Know Your Bible' }).waitFor();
  await seed({ marks: [], results: [] }); // keep later counts independent of this game
});

// ----- own data, backup and restore (spec 14.4, acceptance test 11) -----
const seedRows = {
  ownQuestions: [ownQ('OWN-1', now - 1000, 'How many commandments did God give?')],
  marks: [{ id: 'QB0001', favourite: true, updatedAt: now - 1000 }, { id: 'QB0002', wrong: true, updatedAt: now - 1000 }],
  quizzes: [{ id: 'QZ-1', name: 'Easter quiz', question_ids: ['QB0001', 'OWN-1'], created_at: now - 1000, updatedAt: now - 1000 }],
  results: [{ id: 'R-1', played_at: now - 1000, mode: 'practice', player_name: 'Grace', right: 7, total: 10, updatedAt: now - 1000 }],
  settings: [{ key: 'seconds', value: 30, updatedAt: now - 1000 }],
};
let backupPath;

await check("teacher's own question is counted with the supplied bank", async () => {
  await seed(seedRows);
  await page.reload();
  await page.getByTestId('bank-summary').waitFor();
  assert((await summary()).includes('505 questions ready, including 1 of your own'), await summary());
});

await check('Back up now saves a file containing all own data', async () => {
  await page.goto(BASE + '#/settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Back up now' }).click()]);
  backupPath = `${OUT}/${download.suggestedFilename()}`;
  await download.saveAs(backupPath);
  assert(/^know-your-bible-backup-\d{4}-\d{2}-\d{2}\.json$/.test(download.suggestedFilename()), download.suggestedFilename());
  const b = JSON.parse(readFileSync(backupPath, 'utf8'));
  assert(b.app === 'bible-quiz-backup' && b.format === 1, 'wrong header');
  for (const [table, rows] of Object.entries(seedRows)) assert(b.tables[table]?.length === rows.length, `${table}: ${b.tables[table]?.length}`);
  assert(!JSON.stringify(b).includes('QB0003'), 'supplied bank was copied into the backup');
  await page.getByTestId('settings-message').waitFor();
  assert((await page.getByTestId('last-backup').innerText()).startsWith('Last backup:'), 'last backup date not shown');
});

await check('clear app data, then restore brings everything back (acceptance test 11)', async () => {
  await clearAppData();
  await page.goto(BASE);
  await page.getByTestId('bank-summary').waitFor();
  assert((await summary()).includes('504 questions ready, including 0'), 'data not cleared: ' + (await summary()));
  await page.goto(BASE + '#/settings');
  await page.getByTestId('restore-input').setInputFiles(backupPath);
  const msg = await page.getByTestId('settings-message').innerText();
  assert(msg.includes('6 added'), msg); // 1+2+1+1+1 = 6 rows
  for (const [table, rows] of Object.entries(seedRows)) {
    const got = await readStore(table);
    assert(got.length === rows.length, `${table}: ${got.length} after restore`);
  }
  await page.goto(BASE + '#/play');
  await page.getByTestId('bank-summary').waitFor();
  assert((await summary()).includes('505 questions'), await summary());
});

await check('restoring the same file twice does not duplicate anything', async () => {
  await page.goto(BASE + '#/settings');
  await page.getByTestId('restore-input').setInputFiles(backupPath);
  const msg = await page.getByTestId('settings-message').innerText();
  assert(msg.includes('0 added, 0 updated, 6 already up to date'), msg);
});

await check('restore adds to existing data and keeps newer changes made on the phone', async () => {
  await seed({
    ownQuestions: [
      ownQ('OWN-1', now + 5000, 'EDITED ON PHONE'), // newer than the backup copy
      ownQ('OWN-2', now, 'Made after the backup'), // not in the backup
    ],
  });
  await page.reload();
  await page.getByTestId('restore-input').setInputFiles(backupPath);
  const own = await readStore('ownQuestions');
  assert(own.length === 2, `expected 2 own questions, found ${own.length}`);
  assert(own.find((q) => q.id === 'OWN-1').question === 'EDITED ON PHONE', 'newer phone edit was overwritten');
});

await check('a file that is not a backup is refused and changes nothing', async () => {
  const before = await readStore('ownQuestions');
  await page.getByTestId('restore-input').setInputFiles({ name: 'photo.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  const msg = await page.getByTestId('settings-message').innerText();
  assert(msg.includes('not a Know Your Bible backup'), msg);
  assert((await readStore('ownQuestions')).length === before.length, 'data changed');
});

// ----- weekly backup reminder -----
await check('backup reminder appears after a week with unsaved changes', async () => {
  await seed({ meta: [{ key: 'lastBackupAt', value: now - 8 * DAY }, { key: 'backupSnoozedUntil', value: 0 }] });
  await page.goto(BASE + '#/play');
  await page.reload();
  await page.getByRole('heading', { name: 'Back up your work' }).waitFor({ timeout: 3000 });
});

await check('"Later" hides the reminder for a week', async () => {
  await page.getByRole('button', { name: 'Later' }).click();
  await page.getByRole('heading', { name: 'Back up your work' }).waitFor({ state: 'detached', timeout: 3000 });
  await page.reload();
  await page.getByTestId('bank-summary').waitFor();
  assert((await page.getByRole('heading', { name: 'Back up your work' }).count()) === 0, 'reminder came back');
});

await check('no reminder when nothing changed since the last backup', async () => {
  await seed({ meta: [{ key: 'lastBackupAt', value: now + 60 * DAY }, { key: 'backupSnoozedUntil', value: 0 }] });
  await page.reload();
  await page.getByTestId('bank-summary').waitFor();
  assert((await page.getByRole('heading', { name: 'Back up your work' }).count()) === 0, 'reminder shown');
});

await check('no script errors on any page', async () => {
  assert(pageErrors.length === 0, pageErrors.join(' | '));
});

await page.goto(BASE + '#/settings');
await page.screenshot({ path: `${OUT}/settings-360.png`, fullPage: true });
await page.goto(BASE + '#/play');
await page.screenshot({ path: `${OUT}/play-360.png`, fullPage: true });

await browser.close();
server.kill();
killPort(PORT);
if (process.platform === 'win32') spawn('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });

console.log(`\n${passed} passed, ${failures.length} failed\n`);
process.exit(failures.length ? 1 : 0);
