// A game session chosen on the Play screen and played on the Game screen.
import type { Question } from '../bank/types';
import type { Mode } from '../engine/modes';
import type { Filters } from '../engine/filter';

export interface Session {
  mode: Extract<Mode, 'practice' | 'flash'>;
  questions: Question[];
  playerName?: string;
  startedAt: number;
  // The choices used, so "Practise again" can pick a fresh set.
  filters: Filters;
}
