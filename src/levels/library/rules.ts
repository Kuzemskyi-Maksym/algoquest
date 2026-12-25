import type { Rules } from '../../core/level';
import * as M from './model';
import { binary, halvings, scan } from './solver';

export type ShelfRules = Rules<M.ShelfState, number>;

const shared = {
  legalMoves: M.openable,
  apply: (s: M.ShelfState, i: number): M.ShelfState => ({ ...s, opened: [...s.opened, i] }),
  cost: () => 1,
  isSolved: M.found,
};

const sorted = {
  ...shared,
  solve: binary,
  target: (s: M.ShelfState) => halvings(s.books.length),
  par: (s: M.ShelfState) => halvings(s.books.length) + 2,
  rivals: (s: M.ShelfState) => [{ name: 'scan', moves: scan(s) }],
};

export const linearRules: ShelfRules = {
  ...shared,
  generate: M.generateLinear,
  solve: scan,
  // Opening each book once is always enough: repeats are the only waste.
  target: (s) => s.books.length,
  par: (s) => Math.ceil(s.books.length * 1.5),
};
export const exactRules: ShelfRules = { ...sorted, generate: M.generateExact };
export const guessRules: ShelfRules = { ...sorted, generate: M.generateGuess };
export const firstRules: ShelfRules = { ...sorted, generate: M.generateFirst };
