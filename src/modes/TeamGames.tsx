// Team battle, Competition in rounds, Points board and Spin and answer
// (spec 5.1–5.4). All state lives in `game`, saved after every action.
import { useRef, useState } from 'preact/hooks';
import { t, TYPE_NAMES } from '../strings';
import type { Question, TopicCode } from '../bank/types';
import { TOPIC_CODES } from '../bank/types';
import { TOPIC_NAMES, TOPIC_SHORT } from '../bank/topics';
import { prepare } from '../engine/prepare';
import { startTurn, endTurn, turnOutcome, type TeamCore } from '../engine/teamgame';
import { updateMarks } from '../db/marks';
import { buildBoard, wheelSegments, questionForSegment } from '../engine/gamesetup';
import { Scoreboard } from '../components/team/Scoreboard';
import { TeamTurn } from '../components/team/TeamTurn';
import { TeamSummary } from '../components/team/TeamSummary';
import type { BoardState, GameState, NumbersState, RoundsState, TeamBattleState, WheelState } from './session';

export interface TeamGameProps<S extends GameState> {
  game: S;
  setGame: (g: GameState) => void;
  pool: Question[];
  seconds: number;
  onAgain: () => void;
  onExit: () => void;
}

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Ends the turn and keeps the wrong-answers list up to date (spec 10.4): a question
// no team got goes on the list, and one a team got comes off it.
function closeTurn(core: TeamCore): TeamCore {
  const right = core.turn && turnOutcome(core.turn);
  if (core.turn && right !== undefined) void updateMarks([{ id: core.turn.p.q.id, patch: { wrong: !right } }]).catch(() => {});
  return endTurn(core);
}

function Frame({ core, update, children, sub }: { core: TeamCore; update: (c: TeamCore) => void; children: preact.ComponentChildren; sub?: string }) {
  return (
    <div class="game-scroll">
      <Scoreboard core={core} update={update} active={core.turn?.current} />
      {sub && <p class="progress">{sub}</p>}
      {children}
    </div>
  );
}

function Summary<S extends GameState & { core: TeamCore }>({ game, setGame, onAgain, onExit }: TeamGameProps<S>) {
  return (
    <div class="game-scroll">
      <TeamSummary core={game.core} mode={game.mode} saved={game.saved} onSaved={() => setGame({ ...game, saved: true })} onAgain={onAgain} onExit={onExit} />
    </div>
  );
}

// ---------- Team battle (5.1) ----------

export function TeamBattle(props: TeamGameProps<TeamBattleState>) {
  const { game, setGame, pool, seconds } = props;
  if (game.finished || !game.core.turn) return <Summary {...props} />;
  const update = (core: TeamCore) => setGame({ ...game, core });
  const last = game.index + 1 >= game.queue.length;
  const next = () => {
    const ended = closeTurn(game.core);
    if (last) return setGame({ ...game, core: ended, finished: true });
    const index = game.index + 1;
    setGame({ ...game, index, core: startTurn(ended, prepare(game.queue[index], pool)) });
  };
  return (
    <Frame core={game.core} update={update} sub={t('questionNofM', { i: game.index + 1, n: game.queue.length })}>
      <TeamTurn core={game.core} update={update} seconds={seconds} onNext={next} nextLabel={last ? t('seeResults') : t('nextQuestion')} />
    </Frame>
  );
}

// ---------- Competition in rounds (5.2) ----------

export function RoundsGame(props: TeamGameProps<RoundsState>) {
  const { game, setGame, pool, seconds } = props;
  if (game.finished) return <Summary {...props} />;
  const update = (core: TeamCore) => setGame({ ...game, core });
  const round = game.rounds[game.r];
  const qs = game.queues[game.r] ?? [];
  const lastRound = game.r + 1 >= game.rounds.length;

  const goToNextRound = (core: TeamCore) =>
    lastRound ? setGame({ ...game, core, finished: true }) : setGame({ ...game, core, r: game.r + 1, i: 0, phase: 'intro' });

  if (game.phase === 'intro') {
    return (
      <Frame core={game.core} update={update} sub={t('roundNofM', { i: game.r + 1, n: game.rounds.length })}>
        <section class="round-intro" data-testid="round-intro">
          <h1>{round.name}</h1>
          <p class="big-score">{t('roundIntro', { count: qs.length, points: round.points })}</p>
          <p class="muted">{TYPE_NAMES[round.type]}</p>
          {round.note && <p>{round.note}</p>}
          {qs.length ? (
            <button class="next" onClick={() => setGame({ ...game, phase: 'play', core: startTurn(game.core, prepare(qs[0], pool), round.points) })}>
              {t('startRound')}
            </button>
          ) : (
            <>
              <p class="notice">{t('noRoundQuestions')}</p>
              <button class="next" onClick={() => goToNextRound(game.core)}>
                {lastRound ? t('seeResults') : t('skipRound')}
              </button>
            </>
          )}
        </section>
      </Frame>
    );
  }

  const lastQ = game.i + 1 >= qs.length;
  const next = () => {
    const ended = closeTurn(game.core);
    if (lastQ) return goToNextRound(ended);
    const i = game.i + 1;
    setGame({ ...game, i, core: startTurn(ended, prepare(qs[i], pool), round.points) });
  };
  return (
    <Frame core={game.core} update={update} sub={`${round.name} · ${t('questionNofM', { i: game.i + 1, n: qs.length })}`}>
      <TeamTurn core={game.core} update={update} seconds={seconds} onNext={next} nextLabel={!lastQ ? t('nextQuestion') : lastRound ? t('seeResults') : t('endRound')} />
    </Frame>
  );
}

// ---------- Points board (5.3) ----------

export function BoardGame(props: TeamGameProps<BoardState>) {
  const { game, setGame, pool, seconds } = props;
  if (game.finished) return <Summary {...props} />;
  const update = (core: TeamCore) => setGame({ ...game, core });
  const byId = new Map(game.pool.map((q) => [q.id, q]));

  if (game.phase === 'setup') {
    const setTopic = (col: number, topic: TopicCode) => {
      const topics = game.topics.map((x, i) => (i === col ? topic : x));
      setGame({ ...game, topics, cells: buildBoard(game.pool, topics) });
    };
    return (
      <Frame core={game.core} update={update}>
        <section class="card" data-testid="board-setup">
          <h1>{t('boardSetup')}</h1>
          {game.topics.map((topic, col) => (
            <div key={col}>
              <label for={`col-${col}`}>{t('boardColumn', { n: col + 1 })}</label>
              <select id={`col-${col}`} value={topic} onChange={(e) => setTopic(col, e.currentTarget.value as TopicCode)}>
                {TOPIC_CODES.map((x) => (
                  <option key={x} value={x} disabled={x !== topic && game.topics.includes(x)}>
                    {TOPIC_NAMES[x]}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <p class="count-line">{t('squaresN', { n: game.cells.filter((c) => c.qid).length })}</p>
          <button class="wide" disabled={!game.cells.some((c) => c.qid)} onClick={() => setGame({ ...game, phase: 'pick' })}>
            {t('startBoard')}
          </button>
        </section>
      </Frame>
    );
  }

  if (game.phase === 'play' && game.core.turn && game.cell !== undefined) {
    const next = () => {
      const cells = game.cells.map((c, i) => (i === game.cell ? { ...c, used: true } : c));
      const core = closeTurn(game.core);
      const done = !cells.some((c) => c.qid && !c.used);
      setGame({ ...game, cells, core, phase: 'pick', cell: undefined, finished: done });
    };
    return (
      <Frame core={game.core} update={update}>
        <TeamTurn core={game.core} update={update} seconds={seconds} onNext={next} nextLabel={t('nextQuestion')} />
      </Frame>
    );
  }

  const team = game.core.teams[game.core.nextStarter % game.core.teams.length].name;
  return (
    <Frame core={game.core} update={update}>
      <p class="turn-banner" role="status" data-testid="turn-banner">
        {t('chooseSquare', { team })}
      </p>
      <div class="board" role="grid" data-testid="board" style={{ gridTemplateColumns: `repeat(${game.topics.length}, 1fr)` }}>
        {game.topics.map((topic) => (
          <div key={topic} class="board-head" role="columnheader">
            <span aria-hidden="true">{TOPIC_SHORT[topic]}</span>
            <span class="sr-only">{TOPIC_NAMES[topic]}</span>
          </div>
        ))}
        {game.cells.map((c, i) => {
          const q = c.qid ? byId.get(c.qid) : undefined;
          const state = !q ? t('squareEmpty') : c.used ? t('squareUsed') : '';
          return (
            <button
              key={i}
              role="gridcell"
              class={`board-cell ${c.used ? 'used' : ''}`}
              disabled={!q || c.used}
              aria-label={`${TOPIC_NAMES[c.topic]}, ${c.value}${state ? ', ' + state : ''}`}
              onClick={() => q && setGame({ ...game, phase: 'play', cell: i, core: startTurn(game.core, prepare(q, pool), c.value) })}
            >
              {c.used ? '✓' : q ? c.value : '—'}
            </button>
          );
        })}
      </div>
    </Frame>
  );
}

// ---------- Pick a number ----------
// Each team in turn chooses a number; the question behind it is asked and the
// number is ticked off. Wrong answers pass on as in Team battle.

export function NumbersGame(props: TeamGameProps<NumbersState>) {
  const { game, setGame, pool, seconds } = props;
  if (game.finished) return <Summary {...props} />;
  const update = (core: TeamCore) => setGame({ ...game, core });
  const left = game.used.filter((u) => !u).length;

  if (game.phase === 'play' && game.core.turn && game.cell !== undefined) {
    const next = () => {
      const used = game.used.map((u, i) => u || i === game.cell);
      const core = closeTurn(game.core);
      setGame({ ...game, used, core, phase: 'pick', cell: undefined, finished: used.every(Boolean) });
    };
    return (
      <Frame core={game.core} update={update} sub={t('numberPicked', { n: game.cell + 1 })}>
        <TeamTurn core={game.core} update={update} seconds={seconds} onNext={next} nextLabel={left <= 1 ? t('seeResults') : t('backToNumbers')} />
      </Frame>
    );
  }

  const team = game.core.teams[game.core.nextStarter % game.core.teams.length].name;
  return (
    <Frame core={game.core} update={update} sub={t('numbersLeft', { n: left })}>
      <p class="turn-banner" role="status" data-testid="turn-banner">
        {t('chooseNumber', { team })}
      </p>
      <div class="numbers" data-testid="numbers">
        {game.queue.map((q, i) => (
          <button
            key={i}
            class={`number-cell ${game.used[i] ? 'used' : ''}`}
            disabled={game.used[i]}
            data-testid={`number-${i + 1}`}
            aria-label={game.used[i] ? t('numberUsed', { n: i + 1 }) : String(i + 1)}
            onClick={() => setGame({ ...game, phase: 'play', cell: i, core: startTurn(game.core, prepare(q, pool)) })}
          >
            {game.used[i] ? '✓' : i + 1}
          </button>
        ))}
      </div>
      <button class="secondary wide" onClick={() => setGame({ ...game, finished: true })}>
        {t('finishNow')}
      </button>
    </Frame>
  );
}

// ---------- Spin and answer (5.4) ----------

const WHEEL_COLOURS = ['#1f3a5f', '#d98e04', '#1b6e3a', '#7a3e9d', '#a32020', '#2a7f9e', '#6d4c41', '#3b5bdb'];

export function WheelGame(props: TeamGameProps<WheelState>) {
  const { game, setGame, pool, seconds } = props;
  const [spinning, setSpinning] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const segments = wheelSegments(game.pool, game.core.asked, game.by);
  if (game.finished || (game.phase === 'spin' && (!segments.length || game.played >= game.limit))) return <Summary {...props} game={{ ...game, finished: true }} />;
  const update = (core: TeamCore) => setGame({ ...game, core });
  const label = (k: string) => (game.by === 'type' ? TYPE_NAMES[k] : TOPIC_NAMES[k as TopicCode]);
  const sub = t('questionNofM', { i: Math.min(game.played + 1, game.limit), n: game.limit });

  if (game.phase === 'play' && game.core.turn) {
    const last = game.played + 1 >= game.limit;
    const next = () => setGame({ ...game, core: closeTurn(game.core), played: game.played + 1, phase: 'spin', landed: undefined, finished: last });
    return (
      <Frame core={game.core} update={update} sub={sub}>
        <TeamTurn core={game.core} update={update} seconds={seconds} onNext={next} nextLabel={last ? t('seeResults') : t('nextQuestion')} />
      </Frame>
    );
  }

  const seg = 360 / segments.length;
  const spin = () => {
    const k = Math.floor(Math.random() * segments.length);
    // Land segment k under the pointer at the top, after several full turns.
    const target = 360 - (k + 0.5) * seg;
    const current = ((game.rotation % 360) + 360) % 360;
    const turns = reduceMotion() ? 0 : 4;
    const rotation = game.rotation + turns * 360 + ((target - current + 360) % 360);
    setSpinning(true);
    setGame({ ...game, rotation, landed: segments[k], phase: 'spin' });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setSpinning(false);
      setGame({ ...game, rotation, landed: segments[k], phase: 'landed' });
    }, reduceMotion() ? 300 : 3200);
  };
  const team = game.core.teams[game.core.nextStarter % game.core.teams.length].name;

  return (
    <Frame core={game.core} update={update} sub={sub}>
      <p class="turn-banner" role="status" data-testid="turn-banner">
        {t('turnOf', { team })}
      </p>
      <div class="wheel-wrap" data-testid="wheel">
        <div class="wheel-pointer" aria-hidden="true">▼</div>
        <svg viewBox="-100 -100 200 200" class="wheel" style={{ transform: `rotate(${game.rotation}deg)`, transitionDuration: reduceMotion() ? '0.3s' : '3s' }} aria-hidden="true">
          {segments.map((k, i) => {
            const a0 = ((i * seg - 90) * Math.PI) / 180;
            const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
            const mid = ((i + 0.5) * seg - 90);
            const large = seg > 180 ? 1 : 0;
            const path = segments.length === 1 ? 'M0,-95 A95,95 0 1,1 -0.01,-95 Z' : `M0,0 L${95 * Math.cos(a0)},${95 * Math.sin(a0)} A95,95 0 ${large},1 ${95 * Math.cos(a1)},${95 * Math.sin(a1)} Z`;
            return (
              <g key={k}>
                <path d={path} fill={WHEEL_COLOURS[i % WHEEL_COLOURS.length]} stroke="#fff" stroke-width="1.5" />
                <text transform={`rotate(${mid}) translate(58,0) rotate(${mid > 90 && mid < 270 ? 180 : 0})`} text-anchor="middle" dominant-baseline="middle" fill="#fff" font-size={segments.length > 10 ? 7 : 9} font-weight="700">
                  {label(k).length > 16 ? label(k).slice(0, 15) + '…' : label(k)}
                </text>
              </g>
            );
          })}
          <circle r="10" fill="#fff" />
        </svg>
      </div>
      <ul class="sr-only">
        {segments.map((k) => (
          <li key={k}>{label(k)}</li>
        ))}
      </ul>
      {game.phase === 'landed' && game.landed && !spinning ? (
        <div class="landed" role="status">
          <p class="label">{t('landedOn')}</p>
          <p class="big-score" data-testid="landed">{label(game.landed)}</p>
          <button
            class="next"
            onClick={() => {
              const q = questionForSegment(game.pool, game.core.asked, game.by, game.landed!);
              if (q) setGame({ ...game, phase: 'play', core: startTurn(game.core, prepare(q, pool)) });
            }}
          >
            {t('showQuestion2')}
          </button>
        </div>
      ) : (
        <button class="next" onClick={spin} disabled={spinning} data-testid="spin">
          {spinning ? t('spinning') : t('spin')}
        </button>
      )}
    </Frame>
  );
}
