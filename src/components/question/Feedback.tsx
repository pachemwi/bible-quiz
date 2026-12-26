// After every answer: right or wrong (in words, not colour alone), the correct
// answer, the reference in parentheses and the explanation (spec section 4, rule 4).
import { useState } from 'preact/hooks';
import { t } from '../../strings';
import type { Prepared } from '../../engine/prepare';
import type { AnswerInfo } from './QuestionView';
import { AnswerDisplay } from './AnswerDisplay';
import { VerseSheet } from './VerseSheet';

export function Feedback({ p, answer }: { p: Prepared; answer: AnswerInfo }) {
  const [verseOpen, setVerseOpen] = useState(false);
  const q = p.q;
  return (
    <section class={`feedback ${answer.correct ? 'is-right' : 'is-wrong'}`} role="status" aria-live="polite" data-testid="feedback">
      <p class="verdict">
        <span aria-hidden="true">{answer.correct ? '✓ ' : '✗ '}</span>
        {answer.correct ? t('right') : t('wrong')}
        {answer.partsTotal !== undefined && answer.partsTotal > 1 && !answer.correct && (
          <span class="parts"> {t('partsRight', { right: answer.partsRight ?? 0, total: answer.partsTotal })}</span>
        )}
      </p>
      {p.kind !== 'short' && (
        <div class="answer">
          <p class="label">{t('theAnswer')}</p>
          <AnswerDisplay q={q} />
        </div>
      )}
      {p.kind === 'short' && (
        <div class="answer">
          <p class="label">{t('modelAnswer')}</p>
          <p>{q.answer}</p>
        </div>
      )}
      {q.reference && <p class="ref">({q.reference})</p>}
      {q.explanation && <p class="explain">{q.explanation}</p>}
      {q.reference && (
        <button class="secondary" onClick={() => setVerseOpen(true)}>
          {t('readVerse')}
        </button>
      )}
      {verseOpen && <VerseSheet reference={q.reference} onClose={() => setVerseOpen(false)} />}
    </section>
  );
}
