import { useEffect, useMemo, useState } from 'preact/hooks';
import { t, type StringKey } from '../strings';
import { backupIsDue, saveBackupFile, snoozeBackupReminder } from '../db/backup';
import type { AppData, BankState } from '../app';
import type { Session } from '../modes/session';
import { ChooseQuestions } from '../components/ChooseQuestions';
import { matching, pick, countForMode, type Filters } from '../engine/filter';

export function PlayScreen({
  bank,
  data,
  filters,
  setFilters,
  onStart,
  onChanged,
}: {
  bank: BankState;
  data: AppData;
  filters: Filters;
  setFilters: (f: Filters) => void;
  onStart: (s: Session) => void;
  onChanged: () => void;
}) {
  const [backupDue, setBackupDue] = useState(false);
  const [name, setName] = useState('');

  useEffect(() => {
    backupIsDue().then(setBackupDue).catch(() => setBackupDue(false));
  }, []);

  const list = useMemo(() => matching(data.questions, data.marks, data.quizzes, filters), [data, filters]);
  const askedCount = useMemo(() => [...data.marks.values()].filter((m) => m.askedAt).length, [data.marks]);
  const usable = (mode: Session['mode']) => Math.min(countForMode(list, mode), filters.source === 'quiz' ? Infinity : filters.count);

  const startMode = (mode: Session['mode']) =>
    onStart({
      mode,
      questions: pick(list, filters, mode),
      playerName: mode === 'practice' ? name.trim() || undefined : undefined,
      startedAt: Date.now(),
      filters,
    });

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
          <ChooseQuestions
            filters={filters}
            setFilters={setFilters}
            quizzes={data.quizzes}
            matchCount={list.length}
            askedCount={askedCount}
            onChanged={onChanged}
          />

          <h2 class="section-title">{t('waysTitle')}</h2>

          <ModeCard mode="practice" title="practiceTitle" desc="practiceDesc" count={usable('practice')} onStart={() => startMode('practice')}>
            <label for="practice-name">{t('yourName')}</label>
            <input id="practice-name" type="text" maxLength={30} autoComplete="off" value={name} onInput={(e) => setName(e.currentTarget.value)} />
            <p class="muted small">{t('nameHint')}</p>
          </ModeCard>

          <ModeCard mode="flash" title="flashTitle" desc="flashDesc" count={usable('flash')} onStart={() => startMode('flash')} />
        </>
      )}
    </>
  );
}

function ModeCard({
  mode,
  title,
  desc,
  count,
  onStart,
  children,
}: {
  mode: string;
  title: StringKey;
  desc: StringKey;
  count: number;
  onStart: () => void;
  children?: preact.ComponentChildren;
}) {
  return (
    <section class="card mode-card" data-testid={`mode-${mode}`}>
      <div class="row-between">
        <h3>{t(title)}</h3>
        <span class={count ? 'pill' : 'pill none'} data-testid={`mode-count-${mode}`}>
          {count ? t('modeCount', { n: count }) : t('modeNone')}
        </span>
      </div>
      <p class="muted">{t(desc)}</p>
      {children}
      <button class="wide" disabled={!count} onClick={onStart}>
        {t('start')}
      </button>
    </section>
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
