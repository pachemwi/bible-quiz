// One question in a team game. The teacher reads it aloud, then taps Right or
// Wrong; Wrong passes to the next team (spec 5.1). Who am I? clues, Rapid fire
// with a 60-second timer per team, and the timer all live here.
import { useEffect, useState } from 'preact/hooks';
import { t, TYPE_NAMES } from '../../strings';
import { PICTURE_ALT, pictureUrl } from '../../bank/pictures';
import {
  markRight, markWrong, nextClue, toggleChoices, rapidTick, rapidDone, revealAnswer, pointsFor, rapidPointsPerName,
  type TeamCore,
} from '../../engine/teamgame';
import { Countdown } from '../Countdown';
import { AnswerDisplay } from '../question/AnswerDisplay';
import { VerseSheet } from '../question/VerseSheet';
import { markAsked } from '../../db/actions';

const LETTERS = ['A', 'B', 'C', 'D'];

export function TeamTurn({
  core,
  update,
  seconds,
  onNext,
  nextLabel,
}: {
  core: TeamCore;
  update: (c: TeamCore) => void;
  seconds: number;
  onNext: () => void;
  nextLabel: string;
}) {
  const turn = core.turn!;
  const { p } = turn;
  const q = p.q;
  const [teacherView, setTeacherView] = useState(false);
  const [verseOpen, setVerseOpen] = useState(false);
  const team = core.teams[turn.current]?.name ?? '';
  const passed = turn.tried.length > 0;
  const rapid = turn.rapid;

  // Remember that this question has been asked (spec section 6).
  useEffect(() => void markAsked([q.id]).catch(() => {}), [q.id]);
  useEffect(() => setTeacherView(false), [q.id]);

  const pts = rapid ? rapidPointsPerName(core.pointsMode, turn.fixedPoints) : pointsFor(q, core.pointsMode, turn.clues, turn.fixedPoints);

  return (
    <article class="team-turn" data-testid="team-turn" data-qid={q.id}>
      {!turn.revealed && (
        <p class={`turn-banner ${passed ? 'passed' : ''}`} role="status" data-testid="turn-banner">
          {rapid ? t('rapidTurn', { team }) : passed ? t('passedTo', { team }) : t('turnOf', { team })}
        </p>
      )}

      <p class="q-type">
        {q.type !== 'whoami' && TYPE_NAMES[q.type]}
        {q.translation && <span class="tag">{t('nkjv')}</span>}
        <span class="pill">{rapid ? t('perName', { n: pts }) : t('forPoints', { n: pts })}</span>
      </p>

      {p.kind === 'whoami' ? (
        <>
          <h2 class="game-q">{t('whoamiPrompt')}</h2>
          <ol class="clues big">
            {p.clues.slice(0, turn.revealed ? p.clues.length : turn.clues).map((c, i) => (
              <li key={i}>
                <span class="clue-n">{t('clueN', { i: i + 1 })}</span> {c}
              </li>
            ))}
          </ol>
          {!turn.revealed && turn.clues < p.clues.length && (
            <button class="secondary" onClick={() => update(nextClue(core))}>
              {t('nextClue')} ({t('forPoints', { n: pointsFor(q, core.pointsMode, turn.clues + 1, turn.fixedPoints) })})
            </button>
          )}
        </>
      ) : (
        <h2 class="game-q">{q.question}</h2>
      )}

      {q.type === 'pic' && q.picture && (
        <figure class="q-pic">
          <img src={pictureUrl(q.picture)} alt={PICTURE_ALT[q.picture] ?? ''} width={300} height={200} />
        </figure>
      )}

      {/* Choices / items, which the teacher can show or hide (spec 5.1 item 6) */}
      {(p.kind === 'choice' || p.kind === 'whoami' || p.kind === 'order' || p.kind === 'match') && (
        <>
          {turn.showChoices && !turn.revealed && (
            <div class="team-choices" data-testid="team-choices">
              {(p.kind === 'choice' || p.kind === 'whoami') && (
                <ul class="choices static">
                  {p.choices.map((c, i) => (
                    <li key={c} class="choice">
                      <span class="letter" aria-hidden="true">{LETTERS[i]}</span>
                      <span class="choice-text">{c}</span>
                    </li>
                  ))}
                </ul>
              )}
              {p.kind === 'order' && (
                <ul class="choices static">
                  {p.items.map((c) => (
                    <li key={c} class="choice">
                      <span class="choice-text">{c}</span>
                    </li>
                  ))}
                </ul>
              )}
              {p.kind === 'match' && (
                <div class="match-grid">
                  <ul class="choices static">{p.left.map((c) => <li key={c} class="choice"><span class="choice-text">{c}</span></li>)}</ul>
                  <ul class="choices static">{p.right.map((c) => <li key={c} class="choice"><span class="choice-text">{c}</span></li>)}</ul>
                </div>
              )}
            </div>
          )}
          {!turn.revealed && (
            <button class="link" onClick={() => update(toggleChoices(core))}>
              {turn.showChoices ? t('hideChoices') : t('showChoices')}
            </button>
          )}
        </>
      )}

      {/* Rapid fire: 60 seconds for the team, teacher ticks each correct name */}
      {rapid && !turn.revealed && (
        <div class="rapid" data-testid="rapid">
          <Countdown seconds={60} resetKey={`${q.id}-${rapid.pos}`} label={team} />
          <p class="muted">{t('rapidTick')}</p>
          <ul class="tick-list">
            {p.kind === 'rapid' &&
              p.items.map((name) => {
                const on = rapid.ticked.includes(name);
                return (
                  <li key={name}>
                    <button class={`tick ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => update(rapidTick(core, name))}>
                      <span aria-hidden="true">{on ? '✓' : '○'}</span> {name}
                    </button>
                  </li>
                );
              })}
          </ul>
          <button class="wide" onClick={() => update(rapidDone(core))} data-testid="rapid-done">
            {t('rapidDone', { n: rapid.ticked.length })}
          </button>
        </div>
      )}

      {/* Timer for ordinary questions */}
      {!rapid && !turn.revealed && seconds > 0 && <Countdown seconds={seconds} resetKey={`${q.id}-${turn.current}`} />}

      {/* Teacher can check the answer privately before judging */}
      {!rapid && !turn.revealed && (
        <>
          <button class="link" aria-expanded={teacherView} onClick={() => setTeacherView(!teacherView)}>
            {teacherView ? t('hideTeacherAnswer') : t('showTeacherAnswer')}
          </button>
          {teacherView && (
            <div class="model" data-testid="teacher-answer">
              <p class="label">{t('teacherAnswer')}</p>
              <AnswerDisplay q={q} />
            </div>
          )}
        </>
      )}

      {!rapid && !turn.revealed && (
        <div class="judge">
          <button class="right-btn" onClick={() => update(markRight(core))} data-testid="right">
            {t('rightBtn')}
          </button>
          <button class="wrong-btn" onClick={() => update(markWrong(core))} data-testid="wrong">
            {t('wrongBtn')}
          </button>
        </div>
      )}

      {turn.revealed && (
        <section class="feedback reveal" role="status" data-testid="team-reveal">
          {rapid ? (
            <>
              <p class="label">{t('rapidResults')}</p>
              <ul class="answer-list plain">
                {rapid.order.map((ti) => (
                  <li key={ti}>
                    {core.teams[ti].name}: {rapid.results[ti] ?? 0}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p class="verdict">
              {turn.winner !== undefined ? t('gotPoints', { team: core.teams[turn.winner].name, n: pointsFor(q, core.pointsMode, turn.clues, turn.fixedPoints) }) : t('nobodyGotIt')}
            </p>
          )}
          <div class="answer">
            <p class="label">{t('theAnswer')}</p>
            <AnswerDisplay q={q} />
          </div>
          {q.reference && <p class="ref">({q.reference})</p>}
          {q.explanation && <p class="explain">{q.explanation}</p>}
          {q.reference && (
            <button class="secondary" onClick={() => setVerseOpen(true)}>
              {t('readVerse')}
            </button>
          )}
          {verseOpen && <VerseSheet reference={q.reference} onClose={() => setVerseOpen(false)} />}
        </section>
      )}

      {turn.revealed ? (
        <button class="next" onClick={onNext} data-testid="team-next">
          {nextLabel}
        </button>
      ) : (
        !rapid && (
          <button class="link" onClick={() => update(revealAnswer(core))}>
            {t('revealBtn')}
          </button>
        )
      )}
    </article>
  );
}
