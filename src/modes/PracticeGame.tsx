// Practice (spec section 5.6): one learner answers alone; the app marks each
// answer, shows the explanation, saves the score and lists questions to study again.
import { useMemo, useRef, useState } from 'preact/hooks';
import { t } from '../strings';
import type { Question } from '../bank/types';
import { prepare } from '../engine/prepare';
import { QuestionView, type AnswerInfo } from '../components/question/QuestionView';
import { AnswerDisplay } from '../components/question/AnswerDisplay';
import { db, newId } from '../db/db';
import { updateMarks } from '../db/marks';
import type { Session } from './session';

interface Outcome {
  q: Question;
  correct: boolean;
}

export function PracticeGame({ session, pool, onRestart, onExit }: { session: Session; pool: Question[]; onRestart: () => void; onExit: () => void }) {
  const [index, setIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [answered, setAnswered] = useState(false);
  const [finished, setFinished] = useState(false);
  const saved = useRef(false);
  const qs = session.questions;
  const q = qs[index];
  const prepared = useMemo(() => prepare(q, pool), [q, pool]);
  const right = outcomes.filter((o) => o.correct).length;

  async function onAnswered(a: AnswerInfo) {
    setAnswered(true);
    const next = [...outcomes, { q, correct: a.correct }];
    setOutcomes(next);
    // Remember asked, and keep the wrong list up to date (spec sections 6 and 10.4).
    await updateMarks([{ id: q.id, patch: { askedAt: Date.now(), wrong: !a.correct } }]).catch(() => {});
  }

  async function finish() {
    setFinished(true);
    if (saved.current) return;
    saved.current = true;
    const topic_scores: Record<string, { right: number; asked: number }> = {};
    for (const o of outcomes) {
      for (const tp of o.q.topics) {
        const s = (topic_scores[tp] ??= { right: 0, asked: 0 });
        s.asked++;
        if (o.correct) s.right++;
      }
    }
    const now = Date.now();
    await db.results
      .add({ id: newId('R'), played_at: now, mode: 'practice', player_name: session.playerName, right, total: outcomes.length, topic_scores, updatedAt: now })
      .catch(() => {});
  }

  if (finished) {
    const wrong = outcomes.filter((o) => !o.correct);
    return (
      <div class="game-scroll">
        <section class="summary" data-testid="practice-summary">
          <h1>{t('practiceDone')}</h1>
          <p class="big-score">{t('yourScore', { name: session.playerName ? `${session.playerName}, ` : '', right, total: outcomes.length })}</p>
          {wrong.length === 0 ? (
            <p>✓ {t('allRight')}</p>
          ) : (
            <>
              <h2>{t('studyAgain')}</h2>
              <ul class="study-list" data-testid="study-again">
                {wrong.map((o) => (
                  <li key={o.q.id}>
                    <p class="study-q">{o.q.type === 'whoami' ? o.q.question.split(';').join(' · ') : o.q.question}</p>
                    <AnswerDisplay q={o.q} />
                    <p class="ref">({o.q.reference})</p>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div class="stack">
            <button onClick={onRestart}>{t('playAgain')}</button>
            <button class="secondary" onClick={onExit}>
              {t('backHome')}
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div class="game-scroll">
      <div class="progress" aria-live="polite">
        <span>{t('progress', { i: index + 1, n: qs.length })}</span>
        <span data-testid="score">{t('scoreSoFar', { right })}</span>
      </div>
      <QuestionView key={`${index}-${q.id}`} p={prepared} onAnswered={onAnswered} />
      {answered && (
        <button
          class="next"
          data-testid="next"
          onClick={() => {
            if (index + 1 >= qs.length) return void finish();
            setIndex(index + 1);
            setAnswered(false);
            window.scrollTo(0, 0);
          }}
        >
          {index + 1 >= qs.length ? t('finish') : t('next')}
        </button>
      )}
    </div>
  );
}
