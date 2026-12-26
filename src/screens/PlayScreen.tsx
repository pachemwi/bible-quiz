import { useEffect, useMemo, useState } from 'preact/hooks';
import { t, TYPE_NAMES, type StringKey } from '../strings';
import { backupIsDue, saveBackupFile, snoozeBackupReminder } from '../db/backup';
import type { AppData, BankState } from '../app';
import { MODE_TITLES, type Session, type SessionMode } from '../modes/session';
import { ChooseQuestions } from '../components/ChooseQuestions';
import { countForMode, matching, type Filters } from '../engine/filter';
import { navigate } from '../router';
import { createSession, usableCount } from '../modes/create';
import { useSetting } from '../settings';
import { DEFAULT_ROUNDS, type Round } from '../engine/gamesetup';
import { QUESTION_TYPES, type QuestionType } from '../bank/types';


export function PlayScreen({
  bank,
  data,
  filters,
  setFilters,
  onStart,
  onChanged,
  unfinished,
  onResume,
  onDiscard,
}: {
  bank: BankState;
  data: AppData;
  filters: Filters;
  setFilters: (f: Filters) => void;
  onStart: (s: Session) => void;
  onChanged: () => void;
  unfinished: Session | null;
  onResume: () => void;
  onDiscard: () => void;
}) {
  const [backupDue, setBackupDue] = useState(false);
  const [name, setName] = useState('');
  const [speedName, setSpeedName] = useState('');
  const [rounds] = useSetting('rounds');
  const [wheelBy, setWheelBy] = useSetting('wheelBy');

  useEffect(() => {
    backupIsDue().then(setBackupDue).catch(() => setBackupDue(false));
  }, []);

  const list = useMemo(() => matching(data.questions, data.marks, data.quizzes, filters), [data, filters]);
  const askedCount = useMemo(() => [...data.marks.values()].filter((m) => m.askedAt).length, [data.marks]);
  const ctx = { all: data.questions, marks: data.marks, quizzes: data.quizzes, filters };
  const count = (mode: SessionMode) => usableCount(mode, ctx, rounds);
  // Take-home outputs: homework starts at one question a day; the others use the chosen number.
  const outCount = (mode: 'homework' | 'whatsapp' | 'print') => {
    const n = countForMode(list, mode);
    return filters.source === 'quiz' ? n : Math.min(n, mode === 'homework' ? 7 : filters.count);
  };

  const startMode = async (mode: SessionMode, playerName?: string) => onStart(await createSession(mode, { ...ctx, playerName: playerName?.trim() || undefined }));

  return (
    <>
      <header class="screen-head">
        <h1>{t('appName')}</h1>
        <p class="muted">{t('playIntro')}</p>
      </header>

      {unfinished && <ResumeCard session={unfinished} onResume={onResume} onDiscard={onDiscard} />}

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
          <ChooseQuestions filters={filters} setFilters={setFilters} quizzes={data.quizzes} matchCount={list.length} askedCount={askedCount} onChanged={onChanged} />

          <h2 class="section-title">{t('waysTitle')}</h2>

          <ModeCard mode="practice" title="practiceTitle" desc="practiceDesc" count={count('practice')} onStart={() => startMode('practice', name)}>
            <label for="practice-name">{t('yourName')}</label>
            <input id="practice-name" type="text" maxLength={30} autoComplete="off" value={name} onInput={(e) => setName(e.currentTarget.value)} />
            <p class="muted small">{t('nameHint')}</p>
          </ModeCard>

          <ModeCard mode="flash" title="flashTitle" desc="flashDesc" count={count('flash')} onStart={() => startMode('flash')} />

          <TeamsCard />

          <ModeCard mode="team" title="teamTitle" desc="teamDesc" count={count('team')} onStart={() => startMode('team')} />

          <ModeCard mode="rounds" title="roundsTitle" desc="roundsDesc" count={count('rounds')} onStart={() => startMode('rounds')}>
            <RoundsEditor />
          </ModeCard>

          <ModeCard mode="board" title="boardTitle" desc="boardDesc" count={count('board')} countKey="squaresN" onStart={() => startMode('board')} />

          <ModeCard mode="numbers" title="numbersTitle" desc="numbersDesc" count={count('numbers')} countKey="numbersN" onStart={() => startMode('numbers')} />

          <ModeCard mode="wheel" title="wheelTitle" desc="wheelDesc" count={count('wheel')} onStart={() => startMode('wheel')}>
            <label for="wheel-by">{t('wheelBy')}</label>
            <select id="wheel-by" value={wheelBy} onChange={(e) => setWheelBy(e.currentTarget.value as 'type' | 'topic')}>
              <option value="type">{t('wheelByType')}</option>
              <option value="topic">{t('wheelByTopic')}</option>
            </select>
          </ModeCard>

          <ModeCard mode="corners" title="cornersTitle" desc="cornersDesc" count={count('corners')} onStart={() => startMode('corners')} />

          <ModeCard mode="speed" title="speedTitle" desc="speedDesc" count={count('speed')} onStart={() => startMode('speed', speedName)}>
            <label for="speed-name">{t('yourName')}</label>
            <input id="speed-name" type="text" maxLength={30} autoComplete="off" value={speedName} onInput={(e) => setSpeedName(e.currentTarget.value)} />
          </ModeCard>

          <h2 class="section-title">{t('takeHomeTitle')}</h2>

          <ModeCard mode="homework" title="homeworkTitle" desc="homeworkDesc" count={outCount('homework')} startKey="makeIt" onStart={() => navigate('output', false, 'homework')} />
          <ModeCard mode="whatsapp" title="whatsappTitle" desc="whatsappDesc" count={outCount('whatsapp')} startKey="makeIt" onStart={() => navigate('output', false, 'whatsapp')} />
          <ModeCard mode="print" title="printTitle" desc="printDesc" count={outCount('print')} startKey="makeIt" onStart={() => navigate('output', false, 'print')} />
        </>
      )}
    </>
  );
}

function ResumeCard({ session, onResume, onDiscard }: { session: Session; onResume: () => void; onDiscard: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const g = session.game;
  const teams = g && 'core' in g ? g.core.teams : undefined;
  const time = new Date(session.startedAt).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <section class="banner resume" role="status" data-testid="resume-card">
      <h2>{t('resumeTitle')}</h2>
      <p>{t('resumeBody', { mode: t(MODE_TITLES[session.mode]), time })}</p>
      {teams && (
        <p data-testid="resume-scores">
          {teams.map((x) => `${x.name} ${x.score}`).join(' · ')}
        </p>
      )}
      {confirm ? (
        <>
          <p>
            <strong>{t('confirmDiscard')}</strong>
          </p>
          <div class="row">
            <button class="danger" onClick={onDiscard}>
              {t('discardBtn')}
            </button>
            <button class="secondary" onClick={() => setConfirm(false)}>
              {t('cancel')}
            </button>
          </div>
        </>
      ) : (
        <div class="row">
          <button onClick={onResume}>▶ {t('resumeBtn')}</button>
          <button class="secondary" onClick={() => setConfirm(true)}>
            {t('discardBtn')}
          </button>
        </div>
      )}
    </section>
  );
}

function TeamsCard() {
  const [teams, setTeams] = useSetting('teams');
  const [pointsMode, setPointsMode] = useSetting('pointsMode');
  const [seconds, setSeconds] = useSetting('seconds');
  const [beep, setBeep] = useSetting('beep');
  const setCount = (n: number) => setTeams(Array.from({ length: n }, (_, i) => teams[i] ?? `Team ${i + 1}`));

  return (
    <section class="card" data-testid="teams-card">
      <h2>{t('teamsTitle')}</h2>
      <p class="muted small">{t('teamsDesc')}</p>
      <label for="team-count">{t('teamCount')}</label>
      <select id="team-count" value={teams.length} onChange={(e) => setCount(Number(e.currentTarget.value))}>
        {[2, 3, 4, 5, 6].map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
      <div class="two-col">
        {teams.map((name, i) => (
          <div key={i}>
            <label for={`team-name-${i}`}>{t('teamName', { n: i + 1 })}</label>
            <input
              id={`team-name-${i}`}
              type="text"
              maxLength={20}
              value={name}
              onInput={(e) => setTeams(teams.map((x, j) => (j === i ? e.currentTarget.value : x)))}
              onBlur={() => !name.trim() && setTeams(teams.map((x, j) => (j === i ? `Team ${i + 1}` : x)))}
            />
          </div>
        ))}
      </div>
      <label for="points-mode">{t('pointsSystem')}</label>
      <select id="points-mode" value={pointsMode} onChange={(e) => setPointsMode(e.currentTarget.value as 'level' | 'one')}>
        <option value="level">{t('pointsLevel')}</option>
        <option value="one">{t('pointsOne')}</option>
      </select>
      <label for="seconds">{t('timePerQuestion')}</label>
      <select id="seconds" value={seconds} onChange={(e) => setSeconds(Number(e.currentTarget.value) as 0 | 15 | 30 | 60)}>
        <option value={0}>{t('noTimer')}</option>
        {[15, 30, 60].map((n) => (
          <option key={n} value={n}>
            {t('secondsN', { n })}
          </option>
        ))}
      </select>
      <label class="check">
        <input type="checkbox" checked={beep} onChange={(e) => setBeep(e.currentTarget.checked)} />
        <span>{t('beepSetting')}</span>
      </label>
    </section>
  );
}

function RoundsEditor() {
  const [rounds, setRounds] = useSetting('rounds');
  const [open, setOpen] = useState(false);
  const set = (i: number, patch: Partial<Round>) => setRounds(rounds.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div class="rounds-editor">
      <p class="muted small">{t('roundsTotal', { n: rounds.length })}: {rounds.map((r) => r.name).join(', ')}</p>
      <button class="link" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? '▴ ' + t('hideRounds') : '▾ ' + t('changeRounds')}
      </button>
      {open && (
        <ol class="round-list">
          {rounds.map((r, i) => (
            <li key={i} class="round-row">
              <label for={`round-name-${i}`}>{t('roundName', { n: i + 1 })}</label>
              <input id={`round-name-${i}`} type="text" maxLength={40} value={r.name} onInput={(e) => set(i, { name: e.currentTarget.value })} />
              <div class="three-col">
                <div>
                  <label for={`round-type-${i}`}>{t('roundType')}</label>
                  <select id={`round-type-${i}`} value={r.type} onChange={(e) => set(i, { type: e.currentTarget.value as QuestionType })}>
                    {QUESTION_TYPES.map((x) => (
                      <option key={x} value={x}>
                        {TYPE_NAMES[x]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label for={`round-count-${i}`}>{t('roundCount')}</label>
                  <select id={`round-count-${i}`} value={r.count} onChange={(e) => set(i, { count: Number(e.currentTarget.value) })}>
                    {[1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label for={`round-points-${i}`}>{t('roundPoints')}</label>
                  <select id={`round-points-${i}`} value={r.points} onChange={(e) => set(i, { points: Number(e.currentTarget.value) })}>
                    {[1, 2, 3, 4, 5, 10].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button class="link" disabled={rounds.length <= 1} onClick={() => setRounds(rounds.filter((_, j) => j !== i))}>
                {t('removeRound', { n: i + 1 })}
              </button>
            </li>
          ))}
          <li class="row">
            <button class="secondary" onClick={() => setRounds([...rounds, { name: `Round ${rounds.length + 1}`, type: 'mc', count: 5, points: 1 }])}>
              ＋ {t('addRound')}
            </button>
            <button class="link" onClick={() => setRounds(DEFAULT_ROUNDS)}>
              {t('resetRounds')}
            </button>
          </li>
        </ol>
      )}
    </div>
  );
}

function ModeCard({
  mode,
  title,
  desc,
  count,
  countKey = 'modeCount',
  startKey = 'start',
  onStart,
  children,
}: {
  startKey?: StringKey;
  mode: string;
  title: StringKey;
  desc: StringKey;
  count: number;
  countKey?: StringKey;
  onStart: () => void;
  children?: preact.ComponentChildren;
}) {
  return (
    <section class="card mode-card" data-testid={`mode-${mode}`}>
      <div class="row-between">
        <h3>{t(title)}</h3>
        <span class={count ? 'pill' : 'pill none'} data-testid={`mode-count-${mode}`}>
          {count ? t(countKey, { n: count }) : t('modeNone')}
        </span>
      </div>
      <p class="muted">{t(desc)}</p>
      {children}
      <button class="wide" disabled={!count} onClick={onStart}>
        {t(startKey)}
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
