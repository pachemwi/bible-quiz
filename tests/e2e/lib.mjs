// Shared helpers for the end-to-end checks.
import { chromium } from 'playwright-core';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

export const OUT = 'tests/e2e/out';
mkdirSync(OUT, { recursive: true });

export async function startApp(port) {
  const base = `http://localhost:${port}/`;
  const server = spawn(`npx vite preview --port ${port} --strictPort`, { stdio: 'ignore', shell: true });
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {}
    await sleep(250);
  }
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, acceptDownloads: true });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  const stop = async () => {
    await browser.close();
    server.kill();
    killPort(port);
  };
  return { base, browser, context, page, pageErrors, stop };
}

export function makeChecker() {
  let passed = 0;
  const failures = [];
  return {
    async check(name, fn) {
      try {
        await fn();
        passed++;
        console.log(`  ✓ ${name}`);
      } catch (e) {
        failures.push(name);
        console.log(`  ✗ ${name}\n      ${String(e?.message ?? e).split('\n')[0]}`);
      }
    },
    finish() {
      console.log(`\n${passed} passed, ${failures.length} failed\n`);
      return failures.length;
    },
  };
}

export const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

export async function noSideScroll(page) {
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  assert(w <= 360, `page is ${w}px wide`);
}

export async function readStore(page, store) {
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

// Stop whatever is serving on this port (the preview server runs under a shell,
// so killing the shell alone can leave it running).
export function killPort(port) {
  if (process.platform === 'win32') {
    execSync(
      `powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"`,
      { stdio: 'ignore' },
    );
  } else {
    try { execSync(`fuser -k ${port}/tcp`, { stdio: 'ignore' }); } catch {}
  }
}
