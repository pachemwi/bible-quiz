// A game session chosen on the Play screen and played on the Game screen.
// Team games keep all their state in `game`, which is saved on the device after
// every action so the game can be resumed (spec section 15.5).
import type { Question, TopicCode } from '../bank/types';
import type { Mode } from '../engine/modes';
import type { Filters } from '../engine/filter';
import type { TeamCore } from '../engine/teamgame';
import type { Cell, Round, WheelBy } from '../engine/gamesetup';
import type { Prepared } from '../engine/prepare';
import type { Outcome } from '../engine/results';
import type { StringKey } from '../strings';

export type SessionMode = Extract<Mode, 'practice' | 'flash' | 'team' | 'rounds' | 'board' | 'numbers' | 'wheel' | 'corners' | 'speed'>;

export interface Session {
  mode: SessionMode;
  questions: Question[];
  playerName?: string;
  startedAt: number;
  // The choices used, so "Practise again" can pick a fresh set.
  filters: Filters;
  game?: GameState;
  /** Where to go when the game ends: the Results screen for practice started there. */
  from?: 'results';
}

export type GameState = TeamBattleState | RoundsState | BoardState | NumbersState | WheelState | CornersState | SpeedState;

interface Finished {
  finished?: boolean;
  saved?: boolean;
}

export interface TeamBattleState extends Finished {
  mode: 'team';
  core: TeamCore;
  queue: Question[];
  index: number;
}

export interface RoundsState extends Finished {
  mode: 'rounds';
  core: TeamCore;
  rounds: Round[];
  queues: Question[][];
  r: number; // round index
  i: number; // question index within the round
  phase: 'intro' | 'play';
}

export interface BoardState extends Finished {
  mode: 'board';
  core: TeamCore;
  pool: Question[];
  topics: TopicCode[];
  cells: Cell[];
  phase: 'setup' | 'pick' | 'play';
  cell?: number;
}

export interface WheelState extends Finished {
  mode: 'wheel';
  core: TeamCore;
  pool: Question[];
  by: WheelBy;
  limit: number;
  played: number;
  rotation: number; // total degrees turned, so each spin continues from the last
  landed?: string; // segment chosen by the last spin
  phase: 'spin' | 'landed' | 'play';
}

export interface NumbersState extends Finished {
  mode: 'numbers';
  core: TeamCore;
  queue: Question[]; // the question behind each number, in number order
  used: boolean[]; // ticked-off numbers
  phase: 'pick' | 'play';
  cell?: number;
}

export interface CornersState extends Finished {
  mode: 'corners';
  queue: Prepared[];
  index: number;
  revealed: boolean;
  seconds: number;
}

export interface SpeedState extends Finished {
  mode: 'speed';
  pool: Question[];
  index: number;
  current?: Prepared;
  right: number;
  attempted: number;
  skipped: number;
  wrongIds: string[];
  outcomes?: Outcome[]; // for Topics to revise (spec 10.3)
  endsAt?: number; // set when the minute starts
  last?: { correct: boolean; answer: string };
}

export const TEAM_MODES: SessionMode[] = ['team', 'rounds', 'board', 'numbers', 'wheel'];

export const MODE_TITLES: Record<SessionMode, StringKey> = {
  practice: 'practiceTitle', flash: 'flashTitle', team: 'teamTitle', rounds: 'roundsTitle',
  board: 'boardTitle', numbers: 'numbersTitle', wheel: 'wheelTitle', corners: 'cornersTitle', speed: 'speedTitle',
};
