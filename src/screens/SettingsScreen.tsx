import { useEffect, useRef, useState } from 'preact/hooks';
import { t, formatDate } from '../strings';
import { getMeta } from '../db/db';
import { saveBackupFile, parseBackup, restoreBackup, BackupError } from '../db/backup';
import { Icon } from '../components/Icon';
import type { BankState } from '../app';


export function SettingsScreen({ bank, persisted, onDataChanged }: { bank: BankState; persisted: boolean | null; onDataChanged: () => void }) {
  const [lastBackup, setLastBackup] = useState<number | undefined>();
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = () => getMeta<number>('lastBackupAt').then(setLastBackup);
  useEffect(() => void refresh(), []);

  async function backup() {
    setBusy(true);
    setMessage(null);
    try {
      const outcome = await saveBackupFile();
      setMessage({
        text: outcome === 'shared' ? t('backupShared') : outcome === 'downloaded' ? t('backupSaved') : t('backupCancelled'),
        ok: outcome !== 'cancelled',
      });
      await refresh();
    } catch {
      setMessage({ text: t('backupFailed'), ok: false });
    } finally {
      setBusy(false);
    }
  }

  async function restore(file: File) {
    setBusy(true);
    setMessage(null);
    try {
      const summary = await restoreBackup(parseBackup(await file.text()));
      setMessage({ text: t('restoreDone', { ...summary }), ok: true });
      onDataChanged();
    } catch (e) {
      const key = e instanceof BackupError && e.message === 'newerFormat' ? 'restoreNewerFormat'
        : e instanceof BackupError ? 'restoreNotBackup' : 'restoreFailed';
      setMessage({ text: t(key), ok: false });
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  return (
    <>
      <header class="screen-head">
        <h1>{t('tabSettings')}</h1>
      </header>

      <section class="card">
        <h2>{t('settingsBackupTitle')}</h2>
        <p class="muted">{t('settingsBackupBody')}</p>
        <p data-testid="last-backup">{lastBackup ? t('lastBackup', { date: formatDate(lastBackup) }) : t('neverBackedUp')}</p>
        <div class="stack">
          <button onClick={backup} disabled={busy}>
            <Icon name="save" size={20} /> {t('backupNow')}
          </button>
          <button class="secondary" onClick={() => fileInput.current?.click()} disabled={busy}>
            <Icon name="upload" size={20} /> {t('restoreFromFile')}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            data-testid="restore-input"
            onChange={(e) => {
              const f = (e.currentTarget as HTMLInputElement).files?.[0];
              if (f) void restore(f);
            }}
          />
        </div>
        {message && (
          <p class={message.ok ? 'msg ok' : 'msg bad'} role="status" data-testid="settings-message">
            {message.ok ? '✓ ' : '! '}
            {message.text}
          </p>
        )}
      </section>

      <section class="card">
        <h2>{t('settingsStorageTitle')}</h2>
        {persisted !== null && <p>{persisted ? '✓ ' + t('storageKept') : '! ' + t('storageNotKept')}</p>}
      </section>

      <section class="card">
        <h2>{t('settingsAboutTitle')}</h2>
        <p>{t('aboutVersion', { app: __APP_VERSION__, bank: bank.status === 'ready' ? bank.version : '…' })}</p>
        <p class="muted">{t('aboutWeb')}</p>
        <p class="muted">{t('aboutNkjv')}</p>
      </section>
    </>
  );
}
