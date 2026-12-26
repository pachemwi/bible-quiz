// Four corners (spec 5.5) and Speed round (spec 5.7).
import { useEffect, useState } from 'preact/hooks';
import { t, TYPE_NAMES } from '../strings';
import type { Question } from '../bank/types';
import { prepare, mark } from '../engine/prepare';
import { Countdown, timeUpAlert } from '../components/Countdown';
import { AnswerDisplay } from '../components/question/AnswerDisplay';
import { PICTURE_ALT, pictureUrl } from '../bank/pictures';
import { db, newId } from '../db/db';
import { updateMarks } from '../db/marks';
import { markAsked } from '../db/actions';
import { addOutcome, topicScoresOf } from '../engine/results';
import type { CornersState, GameState, SpeedState } from './session';

const LETTERS = ['A', 'B', 'C', 'D'];

// ---------- Four corners ----------

export function CornersGame({ game, setGame, onExit }: { game: CornersState; setGame: (g: GameState) => void; onExit: () => void }) {
  const p = game.queue[game.index];
  useEffect(() => void (p && markAsked([p.q.id]).catch(() => {})), [p?.q.id]);
  if (!p) return <p class="game-text">{t('cornersDone')}</p>;
  const last = game.index + 1 >= game.queue.length;
  const q = p.q;

  return (
    <div class="game-scroll corners" data-testid="corners" data-qid={q.id}>
      <p class="progress">{t('questionNofM', { i: game.index + 1, n: game.queue.length })}</p>
      <p class="muted">{t('cornersHelp')}</p>
      <p class="q-type">{TYPE_NAMES[q.type]}</p>
      <h2 class="game-q">{q.question}</h2>
      {q.type === 'pic' && q.picture && (
        <figure class="q-pic">
          <img src={pictureUrl(q.picture)} alt={PICTURE_ALT[q.picture] ?? ''} width={300} height={200} />
        </figure>
      )}
      {p.kind === 'choice' && q.type === 'tf' ? (
        <div class="stand-sit">
          <div class={`corner ${game.revealed && q.answer === 'True' ? 'is-right' : ''}`}>
            {game.revealed && q.answer === 'True' && '✓ '}
            {t('standTrue')}
          </div>
          <div class={`corner ${game.revealed && q.answer === 'False' ? 'is-right' : ''}`}>
            {game.revealed && q.answer === 'False' && '✓ '}
            {t('sitFalse')}
          </div>
        </div>
      ) : (
        p.kind === 'choice' && (
          <div class="corner-grid">
            {p.choices.map((c, i) => {
              const right = game.revealed && c === q.answer;
              return (
                <div key={c} class={`corner ${right ? 'is-right' : game.revealed ? 'is-dim' : ''}`} data-testid={right ? 'corner-right' : undefined}>
                  <span class="corner-letter">{LETTERS[i]}</span>
                  <span>{c}</span>
                  {right && <span class="choice-mark">✓ {t('correctChoice')}</span>}
                </div>
              );
            })}
          </div>
        )
      )}
      {!game.revealed && <Countdown seconds={game.seconds} resetKey={q.id} />}
      {game.revealed ? (
        <>
          <section class="feedback is-right">
            <div class="answer">
              <p class="label">{t('theAnswer')}</p>
              <AnswerDisplay q={q} />
            </div>
            {q.reference && <p class="ref">({q.reference})</p>}
            {q.explanation && <p class="explain">{q.explanation}</p>}
          </section>
          <button class="next" onClick={() => (last ? onExit() : setGame({ ...game, index: game.index + 1, revealed: false }))} data-testid="corners-next">
            {last ? t('backHome') : t('nextQuestion')}
          </button>
        </>
      ) : (
        <button class="next" onClick={() => setGame({ ...game, revealed: true })} data-testid="corners-reveal">
          {t('revealBtn')}
        </button>
      )}
    </div>
  );
}

// ---------- Speed round ----------

const SPEED_SECONDS = 60;

export function SpeedGame({
  game,
  setGame,
  pool,
  playerName,
  onAgain,
  onExit,
}: {
  game: SpeedState;
  setGame: (g: GameState) => void;
  pool: Question[];
  playerName?: string;
  onAgain: () => void;
  onExit: () => void;
}) {
  const [now, setNow] = useState(Date.now());
  const running = !!game.endsAt && !game.finished;
  const left = game.endsAt ? Math.max(0, Math.ceil((game.endsAt - now) / 1000)) : SPEED_SECONDS;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [running]);

  // Time up (also when coming back to a saved game after the minute has passed).
  useEffect(() => {
    if (running && left === 0) {
      void timeUpAlert();
      setGame({ ...game, finished: true });
    }
  }, [running, left]);

  // Save the result once (spec 10.1).
  useEffect(() => {
    if (!game.finished || game.saved) return;
    const ts = Date.now();
    void (async () => {
      await db.results.add({ id: newId('R'), played_at: ts, mode: 'speed', player_name: playerName, right: game.right, total: game.attempted, topic_scores: topicScoresOf(game.outcomes ?? []), updatedAt: ts }).catch(() => {});
      setGame({ ...game, saved: true });
    })();
  }, [game.finished]);

  const advance = (patch: Partial<SpeedState>) => {
    const index = game.index + 1;
    const nextQ = game.pool[index];
    const g = { ...game, ...patch, index, current: nextQ ? prepare(nextQ, pool) : undefined };
    if (!nextQ) g.finished = true;
    setGame(g);
  };

  if (game.finished) {
    return (
      <div class="game-scroll">
        <section class="summary" data-testid="speed-summary">
          <h1>{t('speedDone')}</h1>
          <p class="big-score">{t('speedScore', { name: playerName ? `${playerName}: ` : '', right: game.right, attempted: game.attempted })}</p>
          {game.skipped > 0 && <p>{t('speedSkipped', { n: game.skipped })}</p>}
          <div class="stack">
            <button onClick={onAgain}>{t('playAgain')}</button>
            <button class="secondary" onClick={onExit}>
              {t('backHome')}
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!game.endsAt) {
    return (
      <div class="game-scroll center-col">
        <p class="game-text">{t('speedReady')}</p>
        <button class="next" onClick={() => setGame({ ...game, endsAt: Date.now() + SPEED_SECONDS * 1000 })} data-testid="speed-go">
          {t('speedGo')}
        </button>
      </div>
    );
  }

  const p = game.current;
  if (!p || p.kind !== 'choice') return null;
  const choose = (c: string) => {
    const correct = mark(p, { kind: 'choice', choice: c }).correct;
    void updateMarks([{ id: p.q.id, patch: { askedAt: Date.now(), wrong: !correct } }]).catch(() => {});
    advance({
      right: game.right + (correct ? 1 : 0),
      attempted: game.attempted + 1,
      wrongIds: correct ? game.wrongIds : [...game.wrongIds, p.q.id],
      outcomes: addOutcome(game.outcomes, { id: p.q.id, topics: p.q.topics, right: correct }),
      last: { correct, answer: p.q.answer },
    });
  };

  return (
    <div class="game-scroll speed" data-testid="speed" data-qid={p.q.id}>
      <div class="speed-bar">
        <span class={`countdown-num ${left <= 10 ? 'low' : ''}`} role="timer" data-testid="speed-left">
          {left}
        </span>
        <span class="speed-score" data-testid="speed-score">
          ✓ {game.right}
        </span>
      </div>
      <div class="speed-track" aria-hidden="true">
        <div style={{ width: `${(left / SPEED_SECONDS) * 100}%` }} />
      </div>
      {game.last && (
        <p class={`speed-last ${game.last.correct ? 'ok' : 'bad'}`} role="status" aria-live="polite" key={game.attempted}>
          {game.last.correct ? `✓ ${t('right')}` : `✗ ${t('theAnswer')}: ${game.last.answer}`}
        </p>
      )}
      <h2 class="game-q">{p.q.question}</h2>
      <ul class="choices">
        {p.choices.map((c, i) => (
          <li key={c}>
            <button class="choice" onClick={() => choose(c)}>
              <span class="letter" aria-hidden="true">{LETTERS[i]}</span>
              <span class="choice-text">{c}</span>
            </button>
          </li>
        ))}
      </ul>
      <button class="secondary wide" onClick={() => advance({ skipped: game.skipped + 1, last: undefined })} data-testid="speed-skip">
        {t('skip')} →
      </button>
    </div>
  );
}
