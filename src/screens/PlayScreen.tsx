import { useEffect, useState } from 'preact/hooks';
import { t } from '../strings';
import { navigate } from '../router';
import { backupIsDue, saveBackupFile, snoozeBackupReminder } from '../db/backup';
import type { BankState } from '../app';

export function PlayScreen({ bank }: { bank: BankState }) {
  const [backupDue, setBackupDue] = useState(false);

  useEffect(() => {
    backupIsDue().then(setBackupDue).catch(() => setBackupDue(false));
  }, []);

  return (
    <>
      <header class="screen-head">
        <h1>{t('appName')}</h1>
        <p class="muted">{t('playIntro')}</p>
      </header>

      {backupDue && (
        <section class="banner" role="status">
          <h2>{t('backupDueTitle')}</h2>
          <p>{t('backupDueBody')}</p>
          <div class="row">
            <button
              onClick={async () => {
                const outcome = await saveBackupFile().catch(() => 'cancelled' as const);
                if (outcome !== 'cancelled') setBackupDue(false);
              }}
            >
              {t('backupNow')}
            </button>
            <button
              class="secondary"
              onClick={async () => {
                await snoozeBackupReminder();
                setBackupDue(false);
              }}
            >
              {t('later')}
            </button>
          </div>
        </section>
      )}

      <BankLine bank={bank} />

      <section class="card">
        <h2>{t('comingSoon')}</h2>
        <p class="muted">{t('comingSoonGames')}</p>
        <button onClick={() => navigate('game')}>{t('tryGameScreen')}</button>
      </section>
    </>
  );
}

export function BankLine({ bank }: { bank: BankState }) {
  if (bank.status === 'loading') return <p class="muted">{t('loading')}</p>;
  if (bank.status === 'error') return <p class="notice">! {t('bankFailed')}</p>;
  return (
    <p data-testid="bank-summary">
      ✓ {t('bankSummary', { n: bank.total, own: bank.own })}
    </p>
  );
}
