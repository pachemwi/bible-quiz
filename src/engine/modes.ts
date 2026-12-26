// Question types each way of playing leaves out (spec section 5.12).
// One shared rule so every mode uses the same table.
import type { Question, QuestionType } from '../bank/types.ts';

export type Mode =
  | 'practice' | 'flash' | 'speed' | 'corners' | 'whatsapp' | 'print' | 'homework'
  | 'team' | 'rounds' | 'board' | 'wheel' | 'numbers';

export const MODE_EXCLUDES: Record<Mode, QuestionType[]> = {
  practice: ['rapid'],
  speed: ['order', 'match', 'whoami', 'rapid', 'short'],
  corners: ['order', 'match', 'whoami', 'rapid', 'short'],
  whatsapp: ['pic'],
  print: ['pic'],
  homework: ['pic', 'find'],
  flash: [],
  team: [],
  rounds: [],
  board: [],
  wheel: [],
  numbers: [],
};

export const allowedIn = (mode: Mode) => (q: Question) => !MODE_EXCLUDES[mode].includes(q.type);
