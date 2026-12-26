// Team game rules shared by Team battle, Competition in rounds, Points board and
// Spin and answer (spec sections 5.1–5.4 and 9). Pure and serialisable, so a game
// can be saved after every action and resumed (spec section 15.5).
import type { Question } from '../bank/types.ts';
import type { Prepared } from './prepare.ts';
import { addOutcome, type Outcome } from './results.ts';

export interface Team {
  name: string;
  score: number;
}

export type PointsMode = 'level' | 'one';

export interface RapidState {
  order: number[]; // teams in the order they play
  pos: number; // index into order of the team now playing
  ticked: string[]; // names ticked for that team
  results: Record<number, number>; // team -> names right
}

export interface Turn {
  p: Prepared;
  starter: number; // team whose turn it was
  current: number; // team now answering
  tried: number[]; // teams that answered wrongly
  clues: number; // Who am I? clues shown
  showChoices: boolean;
  revealed: boolean; // answer shown
  winner?: number;
  /** Fixed points for this question (board square or competition round), else undefined. */
  fixedPoints?: number;
  rapid?: RapidState;
}

export interface TeamCore {
  teams: Team[];
  undo: number[][]; // score snapshots, most recent last
  pointsMode: PointsMode;
  nextStarter: number;
  turn?: Turn;
  asked: string[];
  /** Questions judged right or wrong, for Topics to revise (spec 10.3). Optional: older saved games lack it. */
  outcomes?: Outcome[];
}

const MAX_UNDO = 100;

export function newCore(names: string[], pointsMode: PointsMode): TeamCore {
  return { teams: names.map((name) => ({ name, score: 0 })), undo: [], pointsMode, nextStarter: 0, asked: [] };
}

// ---------- points (spec section 9) ----------

/** Points for answering this question right, given the clues used for Who am I?. */
export function pointsFor(q: Question, mode: PointsMode, clues = 1, fixed?: number): number {
  if (fixed !== undefined) return fixed; // competition round or board square
  if (mode === 'one') return 1;
  if (q.type === 'whoami') return [30, 20, 10][Math.min(Math.max(clues, 1), 3) - 1];
  if (q.points) return q.points;
  return [10, 20, 30][q.level - 1];
}

/** Points for each correct name in Rapid fire. */
export function rapidPointsPerName(mode: PointsMode, fixed?: number): number {
  if (fixed !== undefined) return fixed;
  return mode === 'one' ? 1 : 5;
}

// ---------- score changes, with undo (spec 5.1 item 6) ----------

function withScores(core: TeamCore, change: (scores: number[]) => number[]): TeamCore {
  const before = core.teams.map((t) => t.score);
  const after = change([...before]);
  if (after.every((s, i) => s === before[i])) return core;
  return {
    ...core,
    teams: core.teams.map((t, i) => ({ ...t, score: after[i] })),
    undo: [...core.undo, before].slice(-MAX_UNDO),
  };
}

export const addPoints = (core: TeamCore, team: number, points: number) =>
  withScores(core, (s) => {
    s[team] += points;
    return s;
  });

export const setScore = (core: TeamCore, team: number, score: number) =>
  withScores(core, (s) => {
    s[team] = Math.round(score);
    return s;
  });

export function undoLast(core: TeamCore): TeamCore {
  if (!core.undo.length) return core;
  const last = core.undo[core.undo.length - 1];
  return { ...core, teams: core.teams.map((t, i) => ({ ...t, score: last[i] })), undo: core.undo.slice(0, -1) };
}

// ---------- turns and passing (spec 5.1 items 2–5) ----------

export function startTurn(core: TeamCore, p: Prepared, fixedPoints?: number): TeamCore {
  const starter = core.nextStarter % core.teams.length;
  const turn: Turn = { p, starter, current: starter, tried: [], clues: 1, showChoices: true, revealed: false, fixedPoints };
  if (p.kind === 'rapid') {
    // Every team gets its own 60 seconds, starting with the team in turn.
    const order = core.teams.map((_, i) => (starter + i) % core.teams.length);
    turn.rapid = { order, pos: 0, ticked: [], results: {} };
  }
  return { ...core, turn, asked: core.asked.includes(p.q.id) ? core.asked : [...core.asked, p.q.id] };
}

/** "Right": points to the team answering, show the answer. */
export function markRight(core: TeamCore): TeamCore {
  const t = core.turn;
  if (!t || t.revealed || t.rapid) return core;
  const pts = pointsFor(t.p.q, core.pointsMode, t.clues, t.fixedPoints);
  const next = addPoints(core, t.current, pts);
  return { ...next, turn: { ...t, revealed: true, winner: t.current } };
}

/** "Wrong": pass to the next team that has not tried; when all have tried, show the answer. */
export function markWrong(core: TeamCore): TeamCore {
  const t = core.turn;
  if (!t || t.revealed || t.rapid) return core;
  const tried = [...t.tried, t.current];
  const n = core.teams.length;
  for (let step = 1; step < n; step++) {
    const cand = (t.current + step) % n;
    if (!tried.includes(cand)) return { ...core, turn: { ...t, tried, current: cand } };
  }
  return { ...core, turn: { ...t, tried, revealed: true } };
}

export const revealAnswer = (core: TeamCore): TeamCore => (core.turn ? { ...core, turn: { ...core.turn, revealed: true } } : core);

export function nextClue(core: TeamCore): TeamCore {
  const t = core.turn;
  if (!t || t.p.kind !== 'whoami' || t.revealed) return core;
  return { ...core, turn: { ...t, clues: Math.min(t.clues + 1, t.p.clues.length) } };
}

export const toggleChoices = (core: TeamCore): TeamCore =>
  core.turn ? { ...core, turn: { ...core.turn, showChoices: !core.turn.showChoices } } : core;

/** After the answer is shown: the turn moves to the next team for the next question. */
export function endTurn(core: TeamCore): TeamCore {
  const t = core.turn;
  if (!t) return core;
  const right = turnOutcome(t);
  const outcomes = right === undefined ? core.outcomes : addOutcome(core.outcomes, { id: t.p.q.id, topics: t.p.q.topics, right });
  return { ...core, turn: undefined, outcomes, nextStarter: (t.starter + 1) % core.teams.length };
}

/**
 * Was the question answered right? True when a team got it, false when at least one
 * team tried and none got it, undefined when it was not judged (the answer was simply
 * shown, or a Rapid fire list, which has no right or wrong).
 */
export function turnOutcome(t: Turn): boolean | undefined {
  if (t.rapid) return undefined;
  if (t.winner !== undefined) return true;
  return t.tried.length > 0 ? false : undefined;
}

// ---------- Rapid fire (spec 4 type 10, 5.2 round 5, 9.3) ----------

export function rapidTick(core: TeamCore, name: string): TeamCore {
  const t = core.turn;
  if (!t?.rapid || t.revealed) return core;
  const ticked = t.rapid.ticked.includes(name) ? t.rapid.ticked.filter((x) => x !== name) : [...t.rapid.ticked, name];
  return { ...core, turn: { ...t, rapid: { ...t.rapid, ticked } } };
}

/** The team now playing has finished: award its names, then move to the next team or show the list. */
export function rapidDone(core: TeamCore): TeamCore {
  const t = core.turn;
  if (!t?.rapid || t.revealed) return core;
  const team = t.rapid.order[t.rapid.pos];
  const count = t.rapid.ticked.length;
  const pts = count * rapidPointsPerName(core.pointsMode, t.fixedPoints);
  const scored = addPoints(core, team, pts);
  const results = { ...t.rapid.results, [team]: count };
  const pos = t.rapid.pos + 1;
  if (pos >= t.rapid.order.length) {
    return { ...scored, turn: { ...t, rapid: { ...t.rapid, results, pos: t.rapid.pos, ticked: [] }, revealed: true } };
  }
  return { ...scored, turn: { ...t, current: t.rapid.order[pos], rapid: { ...t.rapid, results, pos, ticked: [] } } };
}

// ---------- end of game (spec 9.5: a tie must be shown as a tie) ----------

export function standings(teams: Team[]): { winners: number[]; tie: boolean; order: number[] } {
  const order = teams.map((_, i) => i).sort((a, b) => teams[b].score - teams[a].score);
  const top = teams[order[0]]?.score ?? 0;
  const winners = order.filter((i) => teams[i].score === top);
  return { winners, tie: winners.length > 1, order };
}
