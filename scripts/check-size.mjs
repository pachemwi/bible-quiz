// Fails the build if the app files go over the size budget (spec §15.3: under 5 MB incl. pictures).
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const LIMIT = 5 * 1024 * 1024;
const dir = 'dist';

function total(path) {
  const s = statSync(path);
  if (!s.isDirectory()) return s.size;
  return readdirSync(path).reduce((sum, f) => sum + total(join(path, f)), 0);
}

const bytes = total(dir);
const mb = (bytes / 1024 / 1024).toFixed(2);
if (bytes > LIMIT) {
  console.error(`Size check FAILED: ${mb} MB is over the 5 MB budget.`);
  process.exit(1);
}
console.log(`Size check passed: ${mb} MB of 5 MB used.`);
