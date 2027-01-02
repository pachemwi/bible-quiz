// Settings (spec section 11.6): game settings, default question choices, Bible
// translation, text size and colours, backup and restore, start fresh, delete
// results, storage, privacy (spec section 16) and about.
import { useEffect, useRef, useState } from 'preact/hooks';
import { t, formatDate } from '../strings';
import { db, getMeta } from '../db/db';
import { saveBackupFile, parseBackup, restoreBackup, BackupError } from '../db/backup';
import { startFresh, deleteAllResults } from '../db/actions';
import { Icon } from '../components/Icon';
import { ScoringFields } from '../components/ScoringFields';
import { AGE_OPTIONS, COUNTS } from '../components/ChooseQuestions';
import { reloadSettings, useSetting, type TextSize, type Theme } from '../settings';
import type { AgeGroup, Filters } from '../engine/filter';
import type { BankState } from '../app';
import { navigate } from '../router';

type Confirm = 'fresh' | 'results' | null;

export function SettingsScreen({
  bank,
  persisted,
  onDataChanged,
  filters,
  setFilters,
}: {
  bank: BankState;
  persisted: boolean | null;
  onDataChanged: () => void;
  filters: Filters;
  setFilters: (f: Filters) => void;
}) {
  const [lastBackup, setLastBackup] = useState<number | undefined>();
  const [message, setMessage] = useState<{ text: string; ok: boolean; where: 'backup' | 'clean' } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [counts, setCounts] = useState({ asked: 0, results: 0 });
  const [textSize, setTextSize] = useSetting('textSize');
  const [theme, setTheme] = useSetting('theme');
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    setLastBackup(await getMeta<number>('lastBackupAt'));
    const [asked, results] = await Promise.all([db.marks.where('askedAt').above(0).count(), db.results.count()]);
    setCounts({ asked, results });
  };
  useEffect(() => void refresh().catch(() => {}), []);

  async function backup() {
    setBusy(true);
    setMessage(null);
    try {
      const outcome = await saveBackupFile();
      setMessage({
        text: outcome === 'shared' ? t('backupShared') : outcome === 'downloaded' ? t('backupSaved') : t('backupCancelled'),
        ok: outcome !== 'cancelled',
        where: 'backup',
      });
      await refresh();
    } catch {
      setMessage({ text: t('backupFailed'), ok: false, where: 'backup' });
    } finally {
      setBusy(false);
    }
  }

  async function restore(file: File) {
    setBusy(true);
    setMessage(null);
    try {
      const summary = await restoreBackup(parseBackup(await file.text()));
      setMessage({ text: t('restoreDone', { ...summary }), ok: true, where: 'backup' });
      await reloadSettings();
      onDataChanged();
      await refresh();
    } catch (e) {
      const key = e instanceof BackupError && e.message === 'newerFormat' ? 'restoreNewerFormat'
        : e instanceof BackupError ? 'restoreNotBackup' : 'restoreFailed';
      setMessage({ text: t(key), ok: false, where: 'backup' });
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function clean(what: 'fresh' | 'results') {
    await (what === 'fresh' ? startFresh() : deleteAllResults()).catch(() => {});
    setConfirm(null);
    setMessage({ text: what === 'fresh' ? t('freshDone') : t('resultsDeleted'), ok: true, where: 'clean' });
    onDataChanged();
    await refresh();
  }

  // Messages show next to the card that caused them.
  const Message = ({ where }: { where: 'backup' | 'clean' }) =>
    message?.where === where && (
      <p class={message.ok ? 'msg ok' : 'msg bad'} role="status" data-testid="settings-message">
        {message.ok ? '✓ ' : '! '}
        {message.text}
      </p>
    );

  return (
    <>
      <header class="screen-head">
        <h1>{t('tabSettings')}</h1>
      </header>

      <button class="secondary wide help-btn" data-testid="open-help" onClick={() => navigate('help')}>
        ? {t('helpOpen')}
      </button>

      <section class="card" data-testid="settings-games">
        <h2>{t('settingsGamesTitle')}</h2>
        <p class="muted small">{t('settingsGamesBody')}</p>
        <ScoringFields idPrefix="s-" />
      </section>

      <section class="card" data-testid="settings-defaults">
        <h2>{t('settingsDefaultsTitle')}</h2>
        <p class="muted small">{t('settingsDefaultsBody')}</p>
        <div class="two-col">
          <div>
            <label for="s-age">{t('ageGroup')}</label>
            <select id="s-age" value={filters.age} onChange={(e) => setFilters({ ...filters, age: e.currentTarget.value as AgeGroup })}>
              {AGE_OPTIONS.map(([v, k]) => (
                <option key={v} value={v}>
                  {t(k)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label for="s-count">{t('setupCount')}</label>
            <select id="s-count" value={filters.count} onChange={(e) => setFilters({ ...filters, count: Number(e.currentTarget.value) })}>
              {COUNTS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section class="card">
        <h2>{t('settingsBibleTitle')}</h2>
        <p>{t('settingsBibleWeb')}</p>
        <p class="muted small">{t('settingsBibleNkjv')}</p>
      </section>

      <section class="card" data-testid="settings-look">
        <h2>{t('settingsLookTitle')}</h2>
        <fieldset class="choice-group">
          <legend>{t('textSize')}</legend>
          {(['normal', 'large', 'xlarge'] as TextSize[]).map((v) => (
            <label key={v} class="radio">
              <input type="radio" name="text-size" value={v} checked={textSize === v} onChange={() => setTextSize(v)} />
              <span>{t(v === 'normal' ? 'sizeNormal' : v === 'large' ? 'sizeLarge' : 'sizeXLarge')}</span>
            </label>
          ))}
          <p class="muted small">{t('textSizeHint')}</p>
        </fieldset>
        <fieldset class="choice-group">
          <legend>{t('colours')}</legend>
          {(['auto', 'light', 'dark'] as Theme[]).map((v) => (
            <label key={v} class="radio">
              <input type="radio" name="theme" value={v} checked={theme === v} onChange={() => setTheme(v)} />
              <span>{t(v === 'auto' ? 'themeAuto' : v === 'light' ? 'themeLight' : 'themeDark')}</span>
            </label>
          ))}
        </fieldset>
      </section>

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
        <Message where="backup" />
      </section>

      <section class="card" data-testid="settings-clean">
        <h2>{t('settingsCleanTitle')}</h2>
        <div class="stack">
          <div>
            <p class="small">{t('freshBody', { n: counts.asked })}</p>
            {confirm === 'fresh' ? (
              <ConfirmBox text={t('confirmFresh')} onYes={() => clean('fresh')} onNo={() => setConfirm(null)} yes={t('yesStartFresh')} />
            ) : (
              <button class="secondary wide" data-testid="start-fresh" disabled={!counts.asked} onClick={() => setConfirm('fresh')}>
                {t('startFreshBtn')}
              </button>
            )}
          </div>
          <div>
            <p class="small">{t('deleteResultsBody', { n: counts.results })}</p>
            {confirm === 'results' ? (
              <ConfirmBox text={t('confirmDeleteResults')} onYes={() => clean('results')} onNo={() => setConfirm(null)} yes={t('yesDelete')} />
            ) : (
              <button class="secondary wide" data-testid="delete-results" disabled={!counts.results} onClick={() => setConfirm('results')}>
                {t('deleteAll')}
              </button>
            )}
          </div>
        </div>
        <Message where="clean" />
      </section>

      <section class="card">
        <h2>{t('settingsStorageTitle')}</h2>
        {persisted !== null && <p>{persisted ? '✓ ' + t('storageKept') : '! ' + t('storageNotKept')}</p>}
      </section>

      <section class="card" data-testid="settings-privacy">
        <h2>{t('settingsPrivacyTitle')}</h2>
        <ul class="plain-list">
          <li>{t('privacyNoAccount')}</li>
          <li>{t('privacyOnPhone')}</li>
          <li>{t('privacyNoAds')}</li>
          <li>{t('privacyFirstNames')}</li>
        </ul>
      </section>

      <section class="card">
        <h2>{t('settingsAboutTitle')}</h2>
        <p data-testid="about-author">{t('aboutMadeBy')}</p>
        <p>
          {t('aboutContact')}
          <a class="tap-link" href={'mailto:' + t('aboutEmail')}>{t('aboutEmail')}</a>
        </p>
        <p>{t('aboutVersion', { app: __APP_VERSION__, bank: bank.status === 'ready' ? bank.version : '…' })}</p>
        <p class="muted">{t('aboutWeb')}</p>
        <p class="muted">{t('aboutNkjv')}</p>
      </section>
    </>
  );
}

function ConfirmBox({ text, yes, onYes, onNo }: { text: string; yes: string; onYes: () => void; onNo: () => void }) {
  return (
    <div class="confirm">
      <p>{text}</p>
      <div class="row">
        <button class="danger" onClick={onYes}>
          {yes}
        </button>
        <button class="secondary" onClick={onNo}>
          {t('cancel')}
        </button>
      </div>
    </div>
  );
}
