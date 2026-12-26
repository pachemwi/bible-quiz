// Backup to a file and restore from it (spec section 14.4).
// Restore ADDS to what is on the phone and never wipes it. When the same item
// exists in both, the copy changed most recently is kept.
import { db, BACKUP_TABLES, type BackupTable, setMeta, getMeta, lastDataChange } from './db';
import { isNative, shareFile } from '../native';

export const BACKUP_FORMAT = 1;
const APP_TAG = 'bible-quiz-backup'; // inside the file; never change, or older backups could not be restored

export interface BackupFile {
  app: typeof APP_TAG;
  format: number;
  exported_at: string;
  tables: Partial<Record<BackupTable, Record<string, unknown>[]>>;
}

export async function createBackup(): Promise<BackupFile> {
  const tables: BackupFile['tables'] = {};
  for (const t of BACKUP_TABLES) tables[t] = (await db[t].toArray()) as unknown as Record<string, unknown>[];
  return { app: APP_TAG, format: BACKUP_FORMAT, exported_at: new Date().toISOString(), tables };
}

export function backupFileName(date = new Date()) {
  const d = date.toISOString().slice(0, 10);
  return `know-your-bible-backup-${d}.json`;
}

export type SaveOutcome = 'shared' | 'downloaded' | 'cancelled';

// Phones: use the share menu so the teacher can save to Files, Drive or WhatsApp.
// Computers, or phones without file sharing: download the file.
export async function saveBackupFile(): Promise<SaveOutcome> {
  const backup = await createBackup();
  const name = backupFileName();
  // Android app: save the file and open the share menu (Drive, WhatsApp, Files…).
  if (isNative()) {
    const outcome = await shareFile(name, JSON.stringify(backup));
    if (outcome === 'cancelled') return 'cancelled';
    await setMeta('lastBackupAt', Date.now());
    return 'shared';
  }
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  const isPhone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  let outcome: SaveOutcome = 'downloaded';
  if (isPhone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      outcome = 'shared';
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelled';
      download(blob, name); // share failed for another reason; fall back
    }
  } else {
    download(blob, name);
  }
  await setMeta('lastBackupAt', Date.now());
  return outcome;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export interface RestoreSummary {
  added: number;
  updated: number;
  kept: number;
}

export class BackupError extends Error {}

export function parseBackup(text: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('notBackup');
  }
  const b = data as BackupFile;
  if (!b || b.app !== APP_TAG || typeof b.tables !== 'object') throw new BackupError('notBackup');
  if (typeof b.format !== 'number' || b.format > BACKUP_FORMAT) throw new BackupError('newerFormat');
  return b;
}

export async function restoreBackup(backup: BackupFile): Promise<RestoreSummary> {
  const summary: RestoreSummary = { added: 0, updated: 0, kept: 0 };
  await db.transaction('rw', BACKUP_TABLES.map((t) => db[t]), async () => {
    for (const t of BACKUP_TABLES) {
      const rows = backup.tables[t];
      if (!Array.isArray(rows)) continue;
      const table = db[t];
      const keyPath = table.schema.primKey.keyPath as string;
      for (const row of rows) {
        const key = row?.[keyPath];
        if (typeof key !== 'string' || !key) continue;
        const incoming = { ...row, updatedAt: Number(row.updatedAt) || 0 };
        const existing = (await table.get(key as never)) as { updatedAt?: number } | undefined;
        if (!existing) {
          await table.put(incoming as never);
          summary.added++;
        } else if ((existing.updatedAt ?? 0) < incoming.updatedAt) {
          await table.put(incoming as never);
          summary.updated++;
        } else {
          summary.kept++;
        }
      }
    }
  });
  return summary;
}

const WEEK = 7 * 24 * 60 * 60 * 1000;

// Weekly reminder: something changed since the last backup, and it has been a week.
export async function backupIsDue(now = Date.now()): Promise<boolean> {
  const [lastBackup, lastChange, snoozedUntil] = await Promise.all([
    getMeta<number>('lastBackupAt'),
    lastDataChange(),
    getMeta<number>('backupSnoozedUntil'),
  ]);
  if (!lastChange) return false;
  if (snoozedUntil && now < snoozedUntil) return false;
  if (lastBackup && lastChange <= lastBackup) return false;
  const since = lastBackup ?? (await firstUseAt());
  return now - since >= WEEK;
}

export async function snoozeBackupReminder(now = Date.now()) {
  await setMeta('backupSnoozedUntil', now + WEEK);
}

async function firstUseAt(): Promise<number> {
  let first = await getMeta<number>('firstUseAt');
  if (!first) {
    first = Date.now();
    await setMeta('firstUseAt', first);
  }
  return first;
}

export async function recordFirstUse() {
  await firstUseAt();
}
