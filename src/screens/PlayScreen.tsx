import { useEffect, useState } from 'preact/hooks';
import { t } from '../strings';
import { backupIsDue, saveBackupFile, snoozeBackupReminder } from '../db/backup';
import type { BankState } from '../app';
import type { Question } from '../bank/types';
import type { Session } from '../modes/session';
import { SetupCard } from '../modes/SetupCard';

export function PlayScreen({ bank, questions, onStart }: { bank: BankState; questions: Question[]; onStart: (s: Session) => void }) {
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

      {bank.status === 'ready' && (
        <>
          <SetupCard mode="practice" title="practiceTitle" desc="practiceDesc" questions={questions} onStart={onStart} />
          <SetupCard mode="flash" title="flashTitle" desc="flashDesc" questions={questions} onStart={onStart} />
        </>
      )}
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
