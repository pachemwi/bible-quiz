// Choose questions for Practice or Flash cards. Shows the matching count as
// the choices change (spec section 6).
import { useMemo, useState } from 'preact/hooks';
import { t, TYPE_NAMES, type StringKey } from '../strings';
import type { Question, QuestionType } from '../bank/types';
import { QUESTION_TYPES } from '../bank/types';
import { MODE_EXCLUDES } from '../engine/modes';
import { matchingQuestions, pickQuestions, type Session, type SetupChoice } from './session';

const COUNTS = [5, 10, 20, 30];

export function SetupCard({
  mode,
  title,
  desc,
  questions,
  onStart,
}: {
  mode: Session['mode'];
  title: StringKey;
  desc: StringKey;
  questions: Question[];
  onStart: (s: Session) => void;
}) {
  const [choice, setChoice] = useState<SetupChoice>({ type: 'all', level: 0, count: 10 });
  const [name, setName] = useState('');
  const matching = useMemo(() => matchingQuestions(questions, mode, choice).length, [questions, mode, choice.type, choice.level]);
  const types = QUESTION_TYPES.filter((x) => !MODE_EXCLUDES[mode].includes(x));
  const id = (s: string) => `${mode}-${s}`;

  return (
    <section class="card setup" data-testid={`setup-${mode}`}>
      <h2>{t(title)}</h2>
      <p class="muted">{t(desc)}</p>

      <label for={id('type')}>{t('setupType')}</label>
      <select id={id('type')} value={choice.type} onChange={(e) => setChoice({ ...choice, type: e.currentTarget.value as QuestionType | 'all' })}>
        <option value="all">{t('allTypes')}</option>
        {types.map((x) => (
          <option key={x} value={x}>
            {TYPE_NAMES[x]}
          </option>
        ))}
      </select>

      <label for={id('level')}>{t('setupLevel')}</label>
      <select id={id('level')} value={choice.level} onChange={(e) => setChoice({ ...choice, level: Number(e.currentTarget.value) as SetupChoice['level'] })}>
        <option value={0}>{t('anyLevel')}</option>
        <option value={1}>{t('level1')}</option>
        <option value={2}>{t('level2')}</option>
        <option value={3}>{t('level3')}</option>
      </select>

      <label for={id('count')}>{t('setupCount')}</label>
      <select id={id('count')} value={choice.count} onChange={(e) => setChoice({ ...choice, count: Number(e.currentTarget.value) })}>
        {COUNTS.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>

      {mode === 'practice' && (
        <>
          <label for={id('name')}>{t('yourName')}</label>
          <input id={id('name')} type="text" maxLength={30} autoComplete="off" value={name} onInput={(e) => setName(e.currentTarget.value)} />
          <p class="muted small">{t('nameHint')}</p>
        </>
      )}

      <p class={matching ? 'count-line' : 'count-line notice'} aria-live="polite" data-testid={`matching-${mode}`}>
        {matching ? t('matching', { n: matching }) : t('noneMatch')}
      </p>
      <button
        disabled={!matching}
        onClick={() =>
          onStart({ mode, questions: pickQuestions(questions, mode, choice), playerName: name.trim() || undefined, startedAt: Date.now(), choice })
        }
      >
        {t('start')}
      </button>
    </section>
  );
}
