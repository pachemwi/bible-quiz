// Results (spec sections 10 and 11.5): Topics to revise, practice buttons, and the
// saved scores, which can be filtered by name and deleted after a confirmation.
import { useEffect, useMemo, useState } from 'preact/hooks';
import { t } from '../strings';
import type { AppData } from '../app';
import { TOPIC_NAMES } from '../bank/topics';
import type { TopicCode } from '../bank/types';
import { db, type Result } from '../db/db';
import { DEFAULT_FILTERS, type Filters } from '../engine/filter';
import { resultNames, resultsFor, topicsToRevise, weakestTopic } from '../engine/results';
import { standings } from '../engine/teamgame';
import { createSession, usableCount } from '../modes/create';
import { MODE_TITLES, type Session, type SessionMode } from '../modes/session';

const WRONG_MAX = 50;

const when = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function ResultsScreen({ data, playFilters, onStart }: { data: AppData; playFilters: Filters; onStart: (s: Session) => void }) {
  const [results, setResults] = useState<Result[] | null>(null);
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null); // result id, or 'all'

  const load = () =>
    db.results
      .toArray()
      .then(setResults)
      .catch(() => setResults([]));
  useEffect(() => void load(), []);

  const names = useMemo(() => resultNames(results ?? []), [results]);
  // A name that no longer has results (all deleted) falls back to everyone.
  const active = names.some((n) => n === name) ? name : '';
  const shown = useMemo(() => resultsFor(results ?? [], active || undefined), [results, active]);
  const topics = useMemo(() => topicsToRevise(shown), [shown]);
  const weak = weakestTopic(topics);

  const ctx = (filters: Filters) => ({ all: data.questions, marks: data.marks, quizzes: data.quizzes, filters });
  // Practise the weakest topic at the teacher's usual age group and number; if
  // nothing fits that age group, any age.
  const weakFilters = useMemo(() => {
    if (!weak) return undefined;
    const f: Filters = { ...DEFAULT_FILTERS, topic: weak, age: playFilters.age, count: playFilters.count };
    return usableCount('practice', ctx(f)) > 0 ? f : { ...f, age: 'any' as const };
  }, [weak, data, playFilters]);
  const weakCount = weakFilters ? usableCount('practice', ctx(weakFilters)) : 0;
  const wrongFilters: Filters = { ...DEFAULT_FILTERS, source: 'wrong', count: WRONG_MAX };
  const wrongCount = useMemo(() => usableCount('practice', ctx(wrongFilters)), [data]);

  const practise = async (filters: Filters) => {
    const s = await createSession('practice', { ...ctx(filters), playerName: active || undefined });
    onStart({ ...s, from: 'results' });
  };

  const remove = async (ids: string[]) => {
    await db.results.bulkDelete(ids).catch(() => {});
    setConfirm(null);
    await load();
  };

  if (!results) return <p class="muted">{t('loading')}</p>;

  return (
    <>
      <header class="screen-head">
        <h1>{t('tabResults')}</h1>
        <p class="muted">{t('resultsIntro')}</p>
      </header>

      {results.length === 0 ? (
        <section class="card" data-testid="results-empty">
          <h2>{t('resultsNoneTitle')}</h2>
          <p>{t('resultsNoneBody')}</p>
        </section>
      ) : (
        names.length > 0 && (
          <section class="card">
            <label for="r-name" class="first">
              {t('resultsName')}
            </label>
            <select id="r-name" value={active} onChange={(e) => setName((e.target as HTMLSelectElement).value)}>
              <option value="">{t('resultsEveryone')}</option>
              {names.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </section>
        )
      )}

      {results.length > 0 && (
        <section class="card" data-testid="topics">
          <h2>{t('topicsTitle')}</h2>
          {topics.length === 0 ? (
            <p class="muted">{t('topicsNone')}</p>
          ) : (
            <>
              <p class="muted small">{t('topicsIntro')}</p>
              <ol class="topic-list">
                {topics.map((r) => {
                  const pct = Math.round((r.right / r.asked) * 100);
                  return (
                    <li key={r.topic} data-topic={r.topic}>
                      <div class="row-between">
                        <span>{TOPIC_NAMES[r.topic as TopicCode]}</span>
                        <span class="topic-score">{t('topicScore', { right: r.right, asked: r.asked })}</span>
                      </div>
                      <div class={`meter ${pct < 50 ? 'low' : pct < 80 ? 'mid' : 'high'}`} aria-hidden="true">
                        <span style={{ width: `${Math.max(pct, 2)}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
          {topics.length > 0 && !weak && <p data-testid="all-right">✓ {t('topicsAllRight')}</p>}
        </section>
      )}

      <section class="card">
        <h2>{t('practiseTitle')}</h2>
        <div class="stack">
          {weak && (
            <button data-testid="practise-weak" disabled={!weakCount} onClick={() => weakFilters && practise(weakFilters)}>
              {t('practiseWeak', { topic: TOPIC_NAMES[weak] })}
            </button>
          )}
          {wrongCount > 0 ? (
            <button class={weak ? 'secondary' : ''} data-testid="practise-wrong" onClick={() => practise(wrongFilters)}>
              {t('practiseWrong', { n: Math.min(wrongCount, WRONG_MAX) })}
            </button>
          ) : (
            <p class="muted" data-testid="no-wrong">
              {t('noWrong')}
            </p>
          )}
          {wrongCount > 0 && active && <p class="muted small">{t('wrongForEveryone')}</p>}
        </div>
      </section>

      {shown.length > 0 && (
        <section class="card">
          <h2>{t('scoresTitle')}</h2>
          <ul class="result-list" data-testid="result-list">
            {shown.map((r) => (
              <li key={r.id} data-testid="result">
                <div class="row-between">
                  <strong>{MODE_TITLES[r.mode as SessionMode] ? t(MODE_TITLES[r.mode as SessionMode]) : r.mode}</strong>
                  <span class="muted small">{when(r.played_at)}</span>
                </div>
                <ResultLine r={r} />
                {confirm === r.id ? (
                  <div class="confirm">
                    <p>{t('confirmDeleteResult')}</p>
                    <div class="row">
                      <button class="danger" onClick={() => remove([r.id])}>
                        {t('yesDelete')}
                      </button>
                      <button class="secondary" onClick={() => setConfirm(null)}>
                        {t('cancel')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button class="link-btn" onClick={() => setConfirm(r.id)}>
                    {t('deleteResult')}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {confirm === 'all' ? (
            <div class="confirm">
              <p>{active ? t('confirmDeleteAllFor', { name: active, n: shown.length }) : t('confirmDeleteAll', { n: shown.length })}</p>
              <div class="row">
                <button class="danger" data-testid="confirm-delete-all" onClick={() => remove(shown.map((r) => r.id))}>
                  {t('yesDelete')}
                </button>
                <button class="secondary" onClick={() => setConfirm(null)}>
                  {t('cancel')}
                </button>
              </div>
            </div>
          ) : (
            <button class="secondary" data-testid="delete-all" onClick={() => setConfirm('all')}>
              {active ? t('deleteAllFor', { name: active }) : t('deleteAll')}
            </button>
          )}
        </section>
      )}
    </>
  );
}

function ResultLine({ r }: { r: Result }) {
  if (r.teams?.length) {
    const { winners, order } = standings(r.teams);
    return (
      <p class="result-teams">
        {order.map((i, k) => (
          <span key={i}>
            {k > 0 && ' · '}
            {winners.includes(i) && <span aria-label={t('winnerMark')}>★ </span>}
            {r.teams![i].name} <strong>{r.teams![i].score}</strong>
          </span>
        ))}
      </p>
    );
  }
  return (
    <p class="result-score">
      {r.player_name && <span>{r.player_name}: </span>}
      <strong>{t('rightOutOf', { right: r.right ?? 0, total: r.total ?? 0 })}</strong>
    </p>
  );
}
