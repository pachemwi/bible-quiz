// Flash cards (spec section 5.8): question on the front; answer, reference and
// explanation on the back; Next and Previous.
import { useEffect, useState } from 'preact/hooks';
import { t, TYPE_NAMES } from '../strings';
import type { Question } from '../bank/types';
import { splitList, matchPairs } from '../engine/prepare';
import { PICTURE_ALT, pictureUrl } from '../bank/pictures';
import { AnswerDisplay } from '../components/question/AnswerDisplay';
import { VerseSheet } from '../components/question/VerseSheet';
import type { Session } from './session';
import { markAsked } from '../db/actions';

export function FlashGame({ session, onExit }: { session: Session; onExit: () => void }) {
  const [index, setIndex] = useState(0);
  const [back, setBack] = useState(false);
  const [verseOpen, setVerseOpen] = useState(false);
  const qs = session.questions;
  const q = qs[index];
  // Remember each card that has been shown (spec section 6, "already asked").
  useEffect(() => void markAsked([q.id]).catch(() => {}), [q.id]);
  const go = (i: number) => {
    setIndex(i);
    setBack(false);
  };

  return (
    <div class="game-scroll">
      <div class="progress">
        <span>{t('cardN', { i: index + 1, n: qs.length })}</span>
      </div>
      <div
        class={`flashcard ${back ? "is-back" : ""}`}
        onClick={() => setBack(!back)}
        data-testid="flashcard"
        data-qid={q.id}
        aria-live="polite"
      >
        <span class="q-type">
          {TYPE_NAMES[q.type]}
          {q.translation && <span class="tag">{t('nkjv')}</span>}
        </span>
        {!back ? <FlashFront q={q} /> : <FlashBack q={q} />}
      </div>
      {back && q.reference && (
        <button class="secondary" onClick={() => setVerseOpen(true)}>
          {t('readVerse')}
        </button>
      )}
      <div class="flash-nav">
        <button class="secondary" disabled={index === 0} onClick={() => go(index - 1)}>
          ← {t('previous')}
        </button>
        <button onClick={() => setBack(!back)}>{back ? t('showQuestion') : t('showAnswer')}</button>
        {index + 1 < qs.length ? (
          <button class="secondary" onClick={() => go(index + 1)}>
            {t("nextCard")} →
          </button>
        ) : (
          <button class="secondary" onClick={onExit}>
            {t('backHome')}
          </button>
        )}
      </div>
      {index + 1 === qs.length && back && <p class="muted center">{t('flashDone')}</p>}
      {verseOpen && <VerseSheet reference={q.reference} onClose={() => setVerseOpen(false)} />}
    </div>
  );
}

function FlashFront({ q }: { q: Question }) {
  if (q.type === 'whoami') {
    return (
      <span class="card-body">
        <span class="q-text">{t('whoamiPrompt')}</span>
        <span class="card-list">
          {splitList(q.question).map((c, i) => (
            <span key={i} class="card-li">{t('clueN', { i: i + 1 })}: {c}</span>
          ))}
        </span>
      </span>
    );
  }
  return (
    <span class="card-body">
      <span class="q-text">{q.question}</span>
      {q.type === 'pic' && q.picture && <img src={pictureUrl(q.picture)} alt={PICTURE_ALT[q.picture]} width={300} height={200} class="card-pic" />}
      {q.type === 'order' && (
        <span class="card-list">
          {[...splitList(q.answer)].sort().map((x) => (
            <span key={x} class="card-li">• {x}</span>
          ))}
        </span>
      )}
      {q.type === 'match' && (
        <span class="card-list">
          {matchPairs(q.answer).map(([l]) => (
            <span key={l} class="card-li">• {l}</span>
          ))}
        </span>
      )}
    </span>
  );
}

function FlashBack({ q }: { q: Question }) {
  return (
    <span class="card-body">
      <span class="muted small">{q.type === "whoami" ? t("whoamiPrompt") : q.question}</span>
      <AnswerDisplay q={q} />
      {q.reference && <span class="ref">({q.reference})</span>}
      {q.explanation && <span class="explain">{q.explanation}</span>}
    </span>
  );
}
