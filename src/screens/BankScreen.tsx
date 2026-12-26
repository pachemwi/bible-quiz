// Question bank (spec section 7): search, filters, favourites, hide and bring
// back, edit and delete own questions, build and manage saved quizzes.
import { useMemo, useState } from 'preact/hooks';
import { t, TYPE_NAMES } from '../strings';
import { QUESTION_TYPES, TOPIC_CODES, type Question, type QuestionType, type TopicCode } from '../bank/types';
import { TOPIC_NAMES } from '../bank/topics';
import { BOOKS } from '../bible/books';
import { bankList, DEFAULT_BANK_FILTERS, type BankFilters, type BankShow } from '../engine/filter';
import { shuffle } from '../engine/random';
import { splitList, matchPairs } from '../engine/prepare';
import { setFavourite, setHidden, deleteOwnQuestion, saveQuiz, deleteQuiz } from '../db/actions';
import { navigate } from '../router';
import type { AppData, BankState } from '../app';
import { BankLine } from './PlayScreen';

const PAGE = 30;

interface Builder {
  id?: string;
  name: string;
  ids: string[];
  message?: { text: string; ok: boolean };
}

export function BankScreen({ bank, data, onChanged, onPlayQuiz }: { bank: BankState; data: AppData; onChanged: () => void; onPlayQuiz: (id: string) => void }) {
  const [f, setF] = useState<BankFilters>(DEFAULT_BANK_FILTERS);
  const [shown, setShown] = useState(PAGE);
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [confirmQuiz, setConfirmQuiz] = useState<string | null>(null);
  const set = (patch: Partial<BankFilters>) => {
    setF({ ...f, ...patch });
    setShown(PAGE);
  };

  const list = useMemo(() => bankList(data.questions, data.marks, f), [data, f]);
  const books = useMemo(() => {
    const used = new Set(data.questions.map((q) => q.book).filter(Boolean));
    return BOOKS.filter((b) => used.has(b.name));
  }, [data.questions]);
  const byId = useMemo(() => new Map(data.questions.map((q) => [q.id, q])), [data.questions]);

  const toggleInQuiz = (id: string) =>
    builder && setBuilder({ ...builder, message: undefined, ids: builder.ids.includes(id) ? builder.ids.filter((x) => x !== id) : [...builder.ids, id] });

  const add10 = () => {
    if (!builder) return;
    const extra = shuffle(list.filter((q) => !builder.ids.includes(q.id))).slice(0, 10).map((q) => q.id);
    setBuilder({ ...builder, message: undefined, ids: [...builder.ids, ...extra] });
  };

  const save = async () => {
    if (!builder) return;
    if (!builder.name.trim()) return setBuilder({ ...builder, message: { text: t('quizNeedsName'), ok: false } });
    if (!builder.ids.length) return setBuilder({ ...builder, message: { text: t('quizNeedsQuestions'), ok: false } });
    const id = await saveQuiz(builder.name, builder.ids, builder.id);
    setBuilder({ ...builder, id, message: { text: t('quizSaved'), ok: true } });
    onChanged();
  };

  return (
    <>
      <header class="screen-head">
        <h1>{t('tabBank')}</h1>
        <p class="muted">{t('bankIntro')}</p>
      </header>
      <BankLine bank={bank} />

      {/* Saved quizzes */}
      <section class="card" data-testid="saved-quizzes">
        <h2>{t('savedQuizzes')}</h2>
        {data.quizzes.length === 0 && <p class="muted">{t('noQuizzes')}</p>}
        <ul class="quiz-list">
          {data.quizzes.map((qz) => (
            <li key={qz.id} data-testid="quiz-row">
              <div class="row-between">
                <strong>{qz.name}</strong>
                <span class="muted small">{t('modeCount', { n: qz.question_ids.length })}</span>
              </div>
              {confirmQuiz === qz.id ? (
                <div class="confirm">
                  <p>{t('confirmDeleteQuiz', { name: qz.name })}</p>
                  <div class="row">
                    <button
                      class="danger"
                      onClick={async () => {
                        await deleteQuiz(qz.id);
                        setConfirmQuiz(null);
                        onChanged();
                      }}
                    >
                      {t('yesDelete')}
                    </button>
                    <button class="secondary" onClick={() => setConfirmQuiz(null)}>
                      {t('cancel')}
                    </button>
                  </div>
                </div>
              ) : (
                <div class="row">
                  <button onClick={() => onPlayQuiz(qz.id)}>▶ {t('playQuiz')}</button>
                  <button class="secondary" onClick={() => setBuilder({ id: qz.id, name: qz.name, ids: [...qz.question_ids] })}>
                    {t('editQuiz')}
                  </button>
                  <button class="secondary" onClick={() => setConfirmQuiz(qz.id)}>
                    {t('deleteQuiz')}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {!builder && (
          <button class="secondary wide" onClick={() => setBuilder({ name: '', ids: [] })}>
            ＋ {t('buildQuiz')}
          </button>
        )}
      </section>

      {/* Quiz builder */}
      {builder && (
        <section class="card builder" data-testid="builder">
          <h2>{builder.id ? t('editQuiz') + ': ' + builder.name : t('buildQuiz')}</h2>
          <p class="muted small">{t('builderOn')}</p>
          <label for="quiz-name">{t('quizName')}</label>
          <input id="quiz-name" type="text" maxLength={60} value={builder.name} onInput={(e) => setBuilder({ ...builder, name: e.currentTarget.value, message: undefined })} />
          <p class="count-line" data-testid="builder-count">
            {t('quizCount', { n: builder.ids.length })}
          </p>
          {builder.ids.length > 0 && (
            <ol class="builder-list">
              {builder.ids.map((id) => {
                const q = byId.get(id);
                return (
                  <li key={id}>
                    <span>{q ? summary(q) : id}</span>
                    <button class="link" onClick={() => toggleInQuiz(id)} aria-label={`${t('removeFromQuiz')}: ${q ? summary(q) : id}`}>
                      {t('removeFromQuiz')}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          <div class="row">
            <button class="secondary" onClick={add10} disabled={!list.some((q) => !builder.ids.includes(q.id))}>
              {t('add10')}
            </button>
            <button onClick={save}>{t('saveQuiz')}</button>
            <button class="secondary" onClick={() => setBuilder(null)}>
              {t('closeBuilder')}
            </button>
          </div>
          {builder.message && (
            <p class={builder.message.ok ? 'msg ok' : 'msg bad'} role="status">
              {builder.message.ok ? '✓ ' : '! '}
              {builder.message.text}
            </p>
          )}
        </section>
      )}

      {/* Search and filters */}
      <section class="card">
        <label for="b-search">{t('search')}</label>
        <input id="b-search" type="search" placeholder={t('searchPlaceholder')} value={f.search} onInput={(e) => set({ search: e.currentTarget.value })} />
        <div class="two-col">
          <div>
            <label for="b-show">{t('show')}</label>
            <select id="b-show" value={f.show} onChange={(e) => set({ show: e.currentTarget.value as BankShow })}>
              <option value="all">{t('showAll')}</option>
              <option value="favourites">{t('showFavourites')}</option>
              <option value="own">{t('showOwn')}</option>
              <option value="hidden">{t('showHidden')}</option>
            </select>
          </div>
          <div>
            <label for="b-type">{t('setupType')}</label>
            <select id="b-type" value={f.type} onChange={(e) => set({ type: e.currentTarget.value as QuestionType | 'all' })}>
              <option value="all">{t('allTypes')}</option>
              {QUESTION_TYPES.map((x) => (
                <option key={x} value={x}>
                  {TYPE_NAMES[x]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label for="b-topic">{t('topic')}</label>
            <select id="b-topic" value={f.topic} onChange={(e) => set({ topic: e.currentTarget.value as TopicCode | 'all' })}>
              <option value="all">{t('allTopics')}</option>
              {TOPIC_CODES.map((x) => (
                <option key={x} value={x}>
                  {TOPIC_NAMES[x]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label for="b-book">{t('book')}</label>
            <select id="b-book" value={f.book} onChange={(e) => set({ book: e.currentTarget.value })}>
              <option value="">{t('anyBook')}</option>
              {books.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label for="b-level">{t('setupLevel')}</label>
            <select id="b-level" value={f.level} onChange={(e) => set({ level: Number(e.currentTarget.value) as BankFilters['level'] })}>
              <option value={0}>{t('anyLevel')}</option>
              <option value={1}>{t('level1')}</option>
              <option value={2}>{t('level2')}</option>
              <option value={3}>{t('level3')}</option>
            </select>
          </div>
        </div>
        <p class="count-line" aria-live="polite" data-testid="bank-count">
          {t('shownOf', { n: list.length })}
        </p>
      </section>

      {list.length === 0 && <p class="muted">{t('emptyBank')}</p>}
      <ul class="bank-list" data-testid="bank-list">
        {list.slice(0, shown).map((q) => (
          <BankItem
            key={q.id}
            q={q}
            fav={!!data.marks.get(q.id)?.favourite}
            hidden={!!data.marks.get(q.id)?.hidden}
            building={!!builder}
            inQuiz={!!builder?.ids.includes(q.id)}
            onToggleQuiz={() => toggleInQuiz(q.id)}
            onChanged={onChanged}
          />
        ))}
      </ul>
      {shown < list.length && (
        <button class="secondary wide" onClick={() => setShown(shown + PAGE)}>
          {t('showMore')} ({list.length - shown})
        </button>
      )}
    </>
  );
}

// One-line text of a question, for lists.
export function summary(q: Question) {
  return q.type === 'whoami' ? `${t('whoamiPrompt')} ${splitList(q.question)[0]}…` : q.question;
}

function answerText(q: Question) {
  if (q.type === 'order') return splitList(q.answer).join(' → ');
  if (q.type === 'match') return matchPairs(q.answer).map(([l, r]) => `${l} – ${r}`).join('; ');
  if (q.type === 'rapid') return splitList(q.answer).join(', ');
  return q.answer;
}

function BankItem({
  q,
  fav,
  hidden,
  building,
  inQuiz,
  onToggleQuiz,
  onChanged,
}: {
  q: Question;
  fav: boolean;
  hidden: boolean;
  building: boolean;
  inQuiz: boolean;
  onToggleQuiz: () => void;
  onChanged: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const own = q.source === 'own';
  const act = (fn: () => Promise<unknown>) => async () => {
    await fn();
    onChanged();
  };

  return (
    <li class={`bank-item ${inQuiz ? 'in-quiz' : ''}`} data-testid="bank-item" data-qid={q.id}>
      <p class="q-type">
        {TYPE_NAMES[q.type]} · {t('levelN', { n: q.level })}
        {own && <span class="tag">{t('ownTag')}</span>}
        {hidden && <span class="tag">{t('hiddenTag')}</span>}
        {fav && <span aria-label={t('favourite')}>★</span>}
      </p>
      <p class="bank-q">{q.type === 'whoami' ? splitList(q.question).join(' · ') : q.question}</p>
      <p class="bank-a">
        <span class="label-inline">{t('answerLabel')}:</span> {answerText(q)}
        {q.reference && <span class="ref"> ({q.reference})</span>}
      </p>

      {confirm ? (
        <div class="confirm">
          <p>{t('confirmDelete')}</p>
          <div class="row">
            <button class="danger" onClick={act(() => deleteOwnQuestion(q.id))}>
              {t('yesDelete')}
            </button>
            <button class="secondary" onClick={() => setConfirm(false)}>
              {t('cancel')}
            </button>
          </div>
        </div>
      ) : (
        <div class="row item-actions">
          {building && (
            <button class={inQuiz ? '' : 'secondary'} aria-pressed={inQuiz} onClick={onToggleQuiz}>
              {inQuiz ? t('inQuiz') : '＋ ' + t('addToQuiz')}
            </button>
          )}
          <button class="secondary" aria-pressed={fav} aria-label={fav ? t('unfavourite') : t('favourite')} onClick={act(() => setFavourite(q.id, !fav))}>
            {fav ? '★' : '☆'} {t('favourite')}
          </button>
          {own ? (
            <>
              <button class="secondary" onClick={() => navigate('add', false, q.id)}>
                {t('edit')}
              </button>
              <button class="secondary" onClick={() => setConfirm(true)}>
                {t('delete')}
              </button>
            </>
          ) : (
            <button class="secondary" onClick={act(() => setHidden(q.id, !hidden))}>
              {hidden ? t('unhide') : t('hide')}
            </button>
          )}
        </div>
      )}
    </li>
  );
}
