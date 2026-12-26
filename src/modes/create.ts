// Builds a new session for any way of playing, from the teacher's choices and
// settings. Used by the Play screen and by "Play again".
import type { Question } from '../bank/types';
import { matching, pick, type Filters, type MarksMap, type QuizLike } from '../engine/filter';
import { allowedIn } from '../engine/modes';
import { prepare } from '../engine/prepare';
import { shuffle } from '../engine/random';
import { newCore, startTurn } from '../engine/teamgame';
import { buildRounds, suggestBoardTopics, buildBoard } from '../engine/gamesetup';
import { getSetting } from '../settings';
import type { Session, SessionMode, GameState } from './session';

export interface CreateContext {
  all: Question[];
  marks: MarksMap;
  quizzes: readonly QuizLike[];
  filters: Filters;
  playerName?: string;
}

export async function createSession(mode: SessionMode, ctx: CreateContext): Promise<Session> {
  const { all, marks, quizzes, filters } = ctx;
  const list = matching(all, marks, quizzes, filters);
  const base = { mode, startedAt: Date.now(), filters, playerName: ctx.playerName };

  if (mode === 'practice' || mode === 'flash') return { ...base, questions: pick(list, filters, mode) };

  const [teams, pointsMode, seconds, rounds, wheelBy] = await Promise.all([
    getSetting('teams'),
    getSetting('pointsMode'),
    getSetting('seconds'),
    getSetting('rounds'),
    getSetting('wheelBy'),
  ]);
  let game: GameState;
  let questions: Question[] = [];

  switch (mode) {
    case 'team': {
      questions = pick(list, filters, 'team');
      const core = startTurn(newCore(teams, pointsMode), prepare(questions[0], all));
      game = { mode, core, queue: questions, index: 0 };
      break;
    }
    case 'rounds': {
      // Rounds choose their own types, so the type filter is not applied.
      const pool = matching(all, marks, quizzes, { ...filters, type: 'all' });
      const queues = buildRounds(pool, rounds);
      questions = queues.flat();
      game = { mode, core: newCore(teams, pointsMode), rounds, queues, r: 0, i: 0, phase: 'intro' };
      break;
    }
    case 'board': {
      // The board chooses its own topics and levels.
      const pool = matching(all, marks, quizzes, { ...filters, topic: 'all', level: 0 });
      const topics = suggestBoardTopics(pool);
      game = { mode, core: newCore(teams, pointsMode), pool, topics, cells: buildBoard(pool, topics), phase: 'setup' };
      break;
    }
    case 'numbers': {
      questions = pick(list, filters, 'numbers');
      game = { mode, core: newCore(teams, pointsMode), queue: questions, used: questions.map(() => false), phase: 'pick' };
      break;
    }
    case 'wheel': {
      const pool = list.filter(allowedIn('wheel'));
      game = { mode, core: newCore(teams, pointsMode), pool, by: wheelBy, limit: Math.min(filters.count, pool.length), played: 0, rotation: 0, phase: 'spin' };
      break;
    }
    case 'corners': {
      questions = pick(list, filters, 'corners');
      game = { mode, queue: questions.map((q) => prepare(q, all)), index: 0, revealed: false, seconds: seconds || 15 };
      break;
    }
    case 'speed': {
      // Time-limited, so every matching question is available, in random order.
      const pool = shuffle(list.filter(allowedIn('speed')));
      game = { mode, pool, index: 0, current: pool[0] && prepare(pool[0], all), right: 0, attempted: 0, skipped: 0, wrongIds: [] };
      break;
    }
  }
  return { ...base, questions, game };
}

/** How many questions a way of playing would use with the current choices. */
export function usableCount(mode: SessionMode, ctx: Omit<CreateContext, 'playerName'>, rounds?: { type: string; count: number }[]): number {
  const { all, marks, quizzes, filters } = ctx;
  const list = matching(all, marks, quizzes, filters);
  const capped = (n: number) => (filters.source === 'quiz' ? n : Math.min(n, filters.count));
  switch (mode) {
    case 'rounds': {
      const pool = matching(all, marks, quizzes, { ...filters, type: 'all' });
      return (rounds ?? []).reduce((sum, r) => sum + Math.min(r.count, pool.filter((q) => q.type === r.type).length), 0);
    }
    case 'board': {
      const pool = matching(all, marks, quizzes, { ...filters, topic: 'all', level: 0 });
      return buildBoard(pool, suggestBoardTopics(pool)).filter((c) => c.qid).length;
    }
    case 'speed':
      return list.filter(allowedIn('speed')).length;
    default:
      return capped(list.filter(allowedIn(mode)).length);
  }
}
