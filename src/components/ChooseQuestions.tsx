// "Choose questions" panel (spec section 6): source, filters, number, and
// leave out questions already asked. Shows the matching count as filters change.
import { useEffect, useState } from 'preact/hooks';
import { t, TYPE_NAMES, type StringKey } from '../strings';
import { QUESTION_TYPES, TOPIC_CODES, type QuestionType, type TopicCode } from '../bank/types';
import { TOPIC_NAMES } from '../bank/topics';
import { SECTIONS, type SectionCode } from '../bible/books';
import { DEFAULT_FILTERS, type Filters, type Source, type AgeGroup } from '../engine/filter';
import { startFresh } from '../db/actions';
import type { Quiz } from '../db/db';

export const COUNTS = [5, 10, 15, 20, 25, 30, 40, 50];
export const AGE_OPTIONS: [AgeGroup, StringKey][] = [
  ['any', 'anyAge'], ['4-6', 'age46'], ['7-9', 'age79'], ['10-12', 'age1012'], ['teen', 'ageTeen'], ['adult', 'ageAdult'],
];

export function ChooseQuestions({
  filters: f,
  setFilters,
  quizzes,
  matchCount,
  askedCount,
  onChanged,
}: {
  filters: Filters;
  setFilters: (f: Filters) => void;
  quizzes: Quiz[];
  matchCount: number;
  askedCount: number;
  onChanged: () => void;
}) {
  const narrowed = f.type !== 'all' || f.topic !== 'all' || f.level !== 0 || f.testament !== 'any' || f.section !== 'any';
  const [more, setMore] = useState(narrowed);
  // Saved choices load after the first paint; open the extra filters if any are in use,
  // so a teacher always sees what is narrowing the questions.
  useEffect(() => {
    if (narrowed) setMore(true);
  }, [narrowed]);
  const [freshDone, setFreshDone] = useState(false);
  const set = (patch: Partial<Filters>) => setFilters({ ...f, ...patch });
  const isQuiz = f.source === 'quiz';

  return (
    <section class="card choose" data-testid="choose-questions">
      <h2>{t('chooseTitle')}</h2>

      <label for="f-source">{t('source')}</label>
      <select
        id="f-source"
        value={f.source}
        onChange={(e) => {
          const source = e.currentTarget.value as Source;
          set({ source, quizId: source === 'quiz' ? f.quizId ?? quizzes[0]?.id : f.quizId });
        }}
      >
        <option value="all">{t('sourceAll')}</option>
        <option value="favourites">{t('sourceFavourites')}</option>
        <option value="quiz">{t('sourceQuiz')}</option>
        <option value="wrong">{t('sourceWrong')}</option>
      </select>

      {isQuiz &&
        (quizzes.length ? (
          <>
            <label for="f-quiz">{t('whichQuiz')}</label>
            <select id="f-quiz" value={f.quizId} onChange={(e) => set({ quizId: e.currentTarget.value })}>
              {quizzes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.name} ({q.question_ids.length})
                </option>
              ))}
            </select>
            <p class="muted small">{t('quizKeepsOrder')}</p>
          </>
        ) : (
          <p class="notice">{t('noQuizzes')}</p>
        ))}

      {!isQuiz && (
        <>
          <div class="two-col">
            <div>
              <label for="f-age">{t('ageGroup')}</label>
              <select id="f-age" value={f.age} onChange={(e) => set({ age: e.currentTarget.value as AgeGroup })}>
                {AGE_OPTIONS.map(([v, k]) => (
                  <option key={v} value={v}>
                    {t(k)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label for="f-count">{t('setupCount')}</label>
              <select id="f-count" value={f.count} onChange={(e) => set({ count: Number(e.currentTarget.value) })}>
                {COUNTS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label class="check">
            <input id="f-skip" type="checkbox" checked={f.skipAsked} onChange={(e) => set({ skipAsked: e.currentTarget.checked })} />
            <span>{t('skipAsked')}</span>
          </label>
          {askedCount > 0 && (
            <p class="muted small row-between">
              <span data-testid="asked-count">{t('askedCount', { n: askedCount })}</span>
              <button
                class="link"
                onClick={async () => {
                  await startFresh();
                  setFreshDone(true);
                  onChanged();
                }}
              >
                {t('startFreshBtn')}
              </button>
            </p>
          )}
          {freshDone && askedCount === 0 && <p class="msg ok small">✓ {t('startFreshDone')}</p>}

          <button class="link toggle" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? '▴ ' + t('fewerFilters') : '▾ ' + t('moreFilters')}
          </button>

          {more && (
            <div class="more-filters">
              <label for="f-type">{t('setupType')}</label>
              <select id="f-type" value={f.type} onChange={(e) => set({ type: e.currentTarget.value as QuestionType | 'all' })}>
                <option value="all">{t('allTypes')}</option>
                {QUESTION_TYPES.map((x) => (
                  <option key={x} value={x}>
                    {TYPE_NAMES[x]}
                  </option>
                ))}
              </select>

              <label for="f-topic">{t('topic')}</label>
              <select id="f-topic" value={f.topic} onChange={(e) => set({ topic: e.currentTarget.value as TopicCode | 'all' })}>
                <option value="all">{t('allTopics')}</option>
                {TOPIC_CODES.map((x) => (
                  <option key={x} value={x}>
                    {TOPIC_NAMES[x]}
                  </option>
                ))}
              </select>

              <div class="two-col">
                <div>
                  <label for="f-level">{t('setupLevel')}</label>
                  <select id="f-level" value={f.level} onChange={(e) => set({ level: Number(e.currentTarget.value) as Filters['level'] })}>
                    <option value={0}>{t('anyLevel')}</option>
                    <option value={1}>{t('level1')}</option>
                    <option value={2}>{t('level2')}</option>
                    <option value={3}>{t('level3')}</option>
                  </select>
                </div>
                <div>
                  <label for="f-testament">{t('testament')}</label>
                  <select
                    id="f-testament"
                    value={f.testament}
                    onChange={(e) => set({ testament: e.currentTarget.value as Filters['testament'], section: 'any' })}
                  >
                    <option value="any">{t('bothTestaments')}</option>
                    <option value="OT">{t('oldTestament')}</option>
                    <option value="NT">{t('newTestament')}</option>
                  </select>
                </div>
              </div>

              <label for="f-section">{t('section')}</label>
              <select id="f-section" value={f.section} onChange={(e) => set({ section: e.currentTarget.value as SectionCode | 'any' })}>
                <option value="any">{t('allSections')}</option>
                {SECTIONS.filter((s) => f.testament === 'any' || s.testament === f.testament).map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>

              <button class="link" onClick={() => setFilters({ ...DEFAULT_FILTERS, count: f.count, skipAsked: f.skipAsked })}>
                {t('resetFilters')}
              </button>
            </div>
          )}
        </>
      )}

      <p class={matchCount ? 'count-line' : 'count-line notice'} aria-live="polite" data-testid="match-count">
        {matchCount ? t('matching', { n: matchCount }) : t('noneMatch')}
      </p>
    </section>
  );
}
