// Shows one prepared question, takes the learner's answer, marks it and shows
// feedback (spec section 4). Rapid fire is teacher-run and is built with the
// team modes in Stage 5.
import { useState } from 'preact/hooks';
import { t, TYPE_NAMES } from '../../strings';
import { mark, type Prepared, type Marked } from '../../engine/prepare';
import { PICTURE_ALT, pictureUrl } from '../../bank/pictures';
import { Feedback } from './Feedback';
import { OrderInput } from './OrderInput';
import { MatchInput } from './MatchInput';

export interface AnswerInfo extends Marked {
  chosen?: string;
  cluesUsed?: number;
}

const LETTERS = ['A', 'B', 'C', 'D'];

export function QuestionView({ p, onAnswered }: { p: Prepared; onAnswered: (a: AnswerInfo) => void }) {
  const [answer, setAnswer] = useState<AnswerInfo | null>(null);
  const [clues, setClues] = useState(1);
  const [modelShown, setModelShown] = useState(false);
  const q = p.q;

  const done = (a: AnswerInfo) => {
    if (answer) return;
    setAnswer(a);
    onAnswered(a);
  };

  const choose = (choice: string) =>
    done({ ...mark(p, { kind: 'choice', choice }), chosen: choice, ...(p.kind === 'whoami' ? { cluesUsed: clues } : {}) });

  return (
    <article class="question" data-qid={q.id} data-testid="question">
      <p class="q-type">
        {q.type !== "whoami" && TYPE_NAMES[q.type]}
        {q.translation && <span class="tag" title="New King James Version">{t('nkjv')}</span>}
      </p>

      {p.kind === 'whoami' ? (
        <>
          <h2 class="q-text">{t('whoamiPrompt')}</h2>
          <ol class="clues">
            {p.clues.slice(0, answer ? p.clues.length : clues).map((c, i) => (
              <li key={i}>
                <span class="clue-n">{t('clueN', { i: i + 1 })}</span> {c}
              </li>
            ))}
          </ol>
          {!answer && clues < p.clues.length && (
            <button class="secondary" onClick={() => setClues(clues + 1)}>
              {t('nextClue')}
            </button>
          )}
        </>
      ) : (
        <h2 class="q-text">{q.type === 'fill' ? <FillText text={q.question} /> : q.question}</h2>
      )}

      {q.type === 'pic' && q.picture && (
        <figure class="q-pic">
          <img src={pictureUrl(q.picture)} alt={PICTURE_ALT[q.picture] ?? t('pictureLabel')} width={300} height={200} />
        </figure>
      )}

      {(p.kind === 'choice' || p.kind === 'whoami') && (
        <ul class="choices" role="list">
          {p.choices.map((c, i) => {
            const isAnswer = c === q.answer;
            const isChosen = answer?.chosen === c;
            const state = !answer ? '' : isAnswer ? 'is-right' : isChosen ? 'is-wrong' : 'is-dim';
            return (
              <li key={c}>
                <button class={`choice ${state}`} onClick={() => choose(c)} disabled={!!answer} aria-pressed={isChosen}>
                  <span class="letter" aria-hidden="true">{LETTERS[i]}</span>
                  <span class="choice-text">{c}</span>
                  {answer && isAnswer && <span class="choice-mark">✓ {t('correctChoice')}</span>}
                  {answer && isChosen && !isAnswer && <span class="choice-mark">✗ {t('yourChoice')}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {p.kind === 'order' && <OrderInput p={p} disabled={!!answer} onCheck={(order) => done({ ...mark(p, { kind: 'order', order }), chosen: order.join(';') })} />}

      {p.kind === 'match' && <MatchInput p={p} disabled={!!answer} onCheck={(pairs) => done(mark(p, { kind: 'match', pairs }))} />}

      {p.kind === 'short' && !answer && (
        <div class="stack">
          {!modelShown ? (
            <>
              <p class="muted">{t('shortPrompt')}</p>
              <button onClick={() => setModelShown(true)}>{t('showModel')}</button>
            </>
          ) : (
            <>
              <div class="model">
                <p class="label">{t('modelAnswer')}</p>
                <p class="model-text">{q.answer}</p>
              </div>
              <p>
                <strong>{t('selfMarkAsk')}</strong>
              </p>
              <div class="row">
                <button onClick={() => done(mark(p, { kind: 'self', right: true }))}>✓ {t('iWasRight')}</button>
                <button class="secondary" onClick={() => done(mark(p, { kind: 'self', right: false }))}>
                  ✗ {t('iWasWrong')}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {answer && <Feedback p={p} answer={answer} />}
    </article>
  );
}

// Shows the ____ gap as a clear blank that screen readers announce.
function FillText({ text }: { text: string }) {
  const parts = text.split('____');
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 && (
            <>
              {/* Screen readers say "blank"; the drawn gap itself is hidden from them. */}
              <span class="gap" aria-hidden="true">
                {' '.repeat(10)}
              </span>
              <span class="sr-only">{t('gapLabel')}</span>
            </>
          )}
        </span>
      ))}
    </>
  );
}
