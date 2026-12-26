// A game session chosen on the Play screen and played on the Game screen.
import type { Question, QuestionType } from '../bank/types';
import { allowedIn, type Mode } from '../engine/modes';
import { shuffle } from '../engine/random';

export interface Session {
  mode: Extract<Mode, 'practice' | 'flash'>;
  questions: Question[];
  playerName?: string;
  startedAt: number;
  choice: SetupChoice;
}

export interface SetupChoice {
  type: QuestionType | 'all';
  level: 0 | 1 | 2 | 3;
  count: number;
}

// Stage 3 has simple choices; Stage 4 adds the full filters (spec section 6).
export function matchingQuestions(all: Question[], mode: Session['mode'], c: Pick<SetupChoice, 'type' | 'level'>) {
  return all.filter(allowedIn(mode)).filter((q) => (c.type === 'all' || q.type === c.type) && (!c.level || q.level === c.level));
}

export function pickQuestions(all: Question[], mode: Session['mode'], c: SetupChoice): Question[] {
  return shuffle(matchingQuestions(all, mode, c)).slice(0, c.count);
}
