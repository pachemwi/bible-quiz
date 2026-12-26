// Add questions (spec section 7): a single form for every type except Picture,
// editing of own questions, and a paste box for many at once.
import { useEffect, useState } from 'preact/hooks';
import { t, TYPE_NAMES, type StringKey } from '../strings';
import { TOPIC_CODES, type Level, type TopicCode } from '../bank/types';
import { TOPIC_NAMES } from '../bank/topics';
import { OWN_TYPES, buildQuestion, draftFrom, emptyDraft, parsePaste, type Draft, type Errors } from '../bank/own';
import { newId } from '../db/db';
import { saveOwnQuestion, addOwnQuestions } from '../db/actions';
import { navigate } from '../router';
import type { AppData } from '../app';

export function AddScreen({ data, editId, onChanged }: { data: AppData; editId?: string; onChanged: () => void | Promise<void> }) {
  const [tab, setTab] = useState<'one' | 'paste'>('one');
  const editing = editId ? data.questions.find((q) => q.id === editId && q.source === 'own') : undefined;

  return (
    <>
      <header class="screen-head">
        <h1>{editId ? t('editTitle') : t('addTitle')}</h1>
        {!editId && <p class="muted">{t('addIntro')}</p>}
      </header>

      {editId && !editing && data.questions.length > 0 && <p class="notice">{t('notFound')}</p>}

      {!editId && (
        <div class="segmented" role="tablist">
          <button role="tab" aria-selected={tab === 'one'} class={tab === 'one' ? '' : 'secondary'} onClick={() => setTab('one')}>
            {t('addOne')}
          </button>
          <button role="tab" aria-selected={tab === 'paste'} class={tab === 'paste' ? '' : 'secondary'} onClick={() => setTab('paste')}>
            {t('pasteMany')}
          </button>
        </div>
      )}

      {editing && <QuestionForm key={editing.id} initial={draftFrom(editing)} editId={editing.id} onSaved={onChanged} />}
      {!editId && tab === 'one' && <QuestionForm initial={emptyDraft()} onSaved={onChanged} />}
      {!editId && tab === 'paste' && <PasteBox onSaved={onChanged} />}
    </>
  );
}

function Err({ e }: { e?: StringKey }) {
  return e ? (
    <p class="field-error" role="alert">
      ! {t(e)}
    </p>
  ) : null;
}

function QuestionForm({ initial, editId, onSaved }: { initial: Draft; editId?: string; onSaved: () => void | Promise<void> }) {
  const [d, setD] = useState<Draft>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const set = (patch: Partial<Draft>) => {
    setD({ ...d, ...patch });
    setMessage(null);
  };
  const setAt = <K extends 'wrong' | 'clues' | 'items'>(key: K, i: number, v: string) => {
    const arr = [...d[key]];
    arr[i] = v;
    set({ [key]: arr } as Partial<Draft>);
  };

  const needsWrong = ['mc', 'who', 'dyk', 'fill', 'where', 'riddle', 'find', 'book', 'odd', 'num'].includes(d.type);
  const isList = d.type === 'order' || d.type === 'rapid';

  async function submit(e: Event) {
    e.preventDefault();
    const { question, errors } = buildQuestion(d, editId ?? newId('OWN'));
    setErrors(errors);
    if (!question) {
      setMessage({ text: t('fixErrors'), ok: false });
      return;
    }
    await saveOwnQuestion(question);
    await onSaved(); // reload before showing the bank, so it never shows the old text
    if (editId) {
      setMessage({ text: t('changesSaved'), ok: true });
      navigate('bank', true);
    } else {
      // Keep type, level and topics for the next question; clear the rest.
      setD(emptyDraft(d.type, d.level, d.topics));
      setMessage({ text: t('questionSaved'), ok: true });
      window.scrollTo(0, 0);
    }
  }

  return (
    <form class="card form" onSubmit={submit} noValidate data-testid="question-form">
      {message && (
        <p class={message.ok ? 'msg ok' : 'msg bad'} role="status" data-testid="form-message">
          {message.ok ? '✓ ' : '! '}
          {message.text}
        </p>
      )}

      <label for="q-type">{t('type')}</label>
      <select id="q-type" value={d.type} disabled={!!editId} onChange={(e) => set({ type: e.currentTarget.value as Draft['type'] })}>
        {OWN_TYPES.map((x) => (
          <option key={x} value={x}>
            {TYPE_NAMES[x]}
          </option>
        ))}
      </select>

      {d.type === 'whoami' ? (
        <fieldset>
          <legend>{t('cluesLabel')}</legend>
          {d.clues.map((c, i) => (
            <input key={i} type="text" aria-label={t('clueLabelN', { n: i + 1 })} placeholder={t('clueLabelN', { n: i + 1 })} value={c} onInput={(e) => setAt('clues', i, e.currentTarget.value)} />
          ))}
          <button type="button" class="link" onClick={() => set({ clues: [...d.clues, ''] })}>
            ＋ {t('addAnother')}
          </button>
          <Err e={errors.clues} />
        </fieldset>
      ) : (
        <>
          <label for="q-question">{t('questionLabel')}</label>
          {d.type === 'fill' && <p class="muted small">{t('fillHint')}</p>}
          <textarea id="q-question" rows={3} value={d.question} onInput={(e) => set({ question: e.currentTarget.value })} />
          <Err e={errors.question} />
        </>
      )}

      {d.type === 'tf' && (
        <fieldset>
          <legend>{t('tfLabel')}</legend>
          <div class="row">
            {['True', 'False'].map((v) => (
              <label key={v} class="radio">
                <input type="radio" name="tf" value={v} checked={d.answer === v} onChange={() => set({ answer: v })} /> {v}
              </label>
            ))}
          </div>
          <Err e={errors.answer} />
        </fieldset>
      )}

      {(needsWrong || d.type === 'whoami' || d.type === 'short') && (
        <>
          <label for="q-answer">{d.type === 'whoami' ? t('whoamiAnswer') : d.type === 'short' ? t('modelAnswerLabel') : t('answerLabel')}</label>
          {d.type === 'short' ? (
            <textarea id="q-answer" rows={2} value={d.answer} onInput={(e) => set({ answer: e.currentTarget.value })} />
          ) : (
            <input id="q-answer" type="text" inputMode={d.type === 'num' ? 'numeric' : undefined} value={d.answer} onInput={(e) => set({ answer: e.currentTarget.value })} />
          )}
          <Err e={errors.answer} />
        </>
      )}

      {d.type === 'whoami' && (
        <fieldset>
          <legend>{t('genderLabel')}</legend>
          <div class="row">
            <label class="radio">
              <input type="radio" name="gender" checked={d.gender === 'm'} onChange={() => set({ gender: 'm' })} /> {t('man')}
            </label>
            <label class="radio">
              <input type="radio" name="gender" checked={d.gender === 'f'} onChange={() => set({ gender: 'f' })} /> {t('woman')}
            </label>
          </div>
          <Err e={errors.gender} />
        </fieldset>
      )}

      {needsWrong && (
        <fieldset>
          <legend>{t('wrongLabel')}</legend>
          {d.wrong.map((w, i) => (
            <input key={i} type="text" aria-label={t('wrongN', { n: i + 1 })} placeholder={t('wrongN', { n: i + 1 })} inputMode={d.type === 'num' ? 'numeric' : undefined} value={w} onInput={(e) => setAt('wrong', i, e.currentTarget.value)} />
          ))}
          <Err e={errors.wrong} />
        </fieldset>
      )}

      {isList && (
        <fieldset>
          <legend>{d.type === 'order' ? t('orderItems') : t('rapidItems')}</legend>
          {d.items.map((it, i) => (
            <input key={i} type="text" aria-label={t('itemN', { n: i + 1 })} placeholder={t('itemN', { n: i + 1 })} value={it} onInput={(e) => setAt('items', i, e.currentTarget.value)} />
          ))}
          <button type="button" class="link" onClick={() => set({ items: [...d.items, ''] })}>
            ＋ {t('addAnother')}
          </button>
          <Err e={errors.items} />
        </fieldset>
      )}

      {d.type === 'match' && (
        <fieldset>
          <legend>{t('pairsLabel')}</legend>
          {d.pairs.map(([l, r], i) => (
            <div class="pair-row" key={i}>
              <input type="text" aria-label={t('pairLeft', { n: i + 1 })} placeholder={t('pairLeft', { n: i + 1 })} value={l} onInput={(e) => set({ pairs: d.pairs.map((p, j) => (j === i ? [e.currentTarget.value, p[1]] : p)) })} />
              <span aria-hidden="true">=</span>
              <input type="text" aria-label={t('pairRight', { n: i + 1 })} placeholder={t('pairRight', { n: i + 1 })} value={r} onInput={(e) => set({ pairs: d.pairs.map((p, j) => (j === i ? [p[0], e.currentTarget.value] : p)) })} />
            </div>
          ))}
          <button type="button" class="link" onClick={() => set({ pairs: [...d.pairs, ['', '']] })}>
            ＋ {t('addAnother')}
          </button>
          <Err e={errors.pairs} />
        </fieldset>
      )}

      <label for="q-ref">{t('referenceLabel')}</label>
      <p class="muted small">{t('referenceHint')}</p>
      <input id="q-ref" type="text" value={d.reference} onInput={(e) => set({ reference: e.currentTarget.value })} />
      <Err e={errors.reference} />

      <label for="q-expl">{t('explanationLabel')}</label>
      <textarea id="q-expl" rows={2} value={d.explanation} onInput={(e) => set({ explanation: e.currentTarget.value })} />

      <LevelTopics level={d.level} topics={d.topics} onChange={(level, topics) => set({ level, topics })} idPrefix="q" />
      <Err e={errors.topics} />

      <button type="submit" class="wide">
        {editId ? t('saveChanges') : t('saveQuestion')}
      </button>
    </form>
  );
}

function LevelTopics({ level, topics, onChange, idPrefix }: { level: Level; topics: TopicCode[]; onChange: (l: Level, t: TopicCode[]) => void; idPrefix: string }) {
  return (
    <>
      <label for={`${idPrefix}-level`}>{t('levelLabel')}</label>
      <select id={`${idPrefix}-level`} value={level} onChange={(e) => onChange(Number(e.currentTarget.value) as Level, topics)}>
        <option value={1}>{t('level1')}</option>
        <option value={2}>{t('level2')}</option>
        <option value={3}>{t('level3')}</option>
      </select>
      <fieldset>
        <legend>{t('topicsLabel')}</legend>
        <div class="chips">
          {TOPIC_CODES.map((code) => {
            const on = topics.includes(code);
            return (
              <label key={code} class={`chip ${on ? 'on' : ''}`}>
                <input type="checkbox" checked={on} onChange={() => onChange(level, on ? topics.filter((x) => x !== code) : [...topics, code])} />
                {on ? '✓ ' : ''}
                {TOPIC_NAMES[code]}
              </label>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}

function PasteBox({ onSaved }: { onSaved: () => void | Promise<void> }) {
  const [text, setText] = useState('');
  const [level, setLevel] = useState<Level>(1);
  const [topics, setTopics] = useState<TopicCode[]>(['gk']);
  const [result, setResult] = useState<{ added: number; failed: number } | null>(null);
  const [empty, setEmpty] = useState(false);

  useEffect(() => setEmpty(false), [text]);

  async function add() {
    if (!text.trim()) return setEmpty(true);
    const { questions, failed } = parsePaste(text, { level, topics }, () => newId('OWN'));
    if (questions.length) await addOwnQuestions(questions);
    setText(failed.join('\n')); // lines that could not be read stay in the box
    setResult({ added: questions.length, failed: failed.length });
    await onSaved();
  }

  return (
    <section class="card form" data-testid="paste-box">
      <p>{t('pasteHelp')}</p>
      <pre class="pattern">
        question | answer | wrong | wrong | wrong | reference{'\n'}statement | True | reference{'\n'}Short answer | question | answer | reference
      </pre>
      <p class="muted small">{t('referenceHint')}</p>
      <p>
        <strong>{t('pasteBatch')}</strong>
      </p>
      <LevelTopics level={level} topics={topics} onChange={(l, tp) => { setLevel(l); setTopics(tp); }} idPrefix="paste" />
      <label for="paste-text">{t('pasteBox')}</label>
      <textarea id="paste-text" rows={10} value={text} onInput={(e) => setText(e.currentTarget.value)} spellcheck={false} />
      {result && (
        <div role="status" data-testid="paste-result">
          {result.added > 0 && <p class="msg ok">✓ {t('pasteResult', { added: result.added })}</p>}
          {result.failed > 0 && <p class="msg bad">! {t('pasteFailed', { n: result.failed })}</p>}
        </div>
      )}
      {empty && <p class="msg bad">! {t('pasteEmpty')}</p>}
      <button class="wide" onClick={add} disabled={!topics.length}>
        {t('pasteAdd')}
      </button>
    </section>
  );
}
