import type { Rules } from '../../core/level';
import { totalCost } from '../../core/replay';
import * as M from './model';
import * as Solve from './solver';

export const adjacentRules: Rules<M.BeltState, M.SwapMove> = {
  generate: M.generateAdjacent,
  legalMoves: (s) => s.crates.slice(1).map((_, i) => [i, i + 1]),
  apply: (s, [i, j]) => ({ crates: M.swapAt(s.crates, i, j) }),
  cost: () => 1,
  isSolved: (s) => M.isSorted(s.crates),
  solve: Solve.bubble,
  target: (s) => M.inversions(s.crates),
  par: (s) => M.inversions(s.crates) + 4,
};

export const swapRules: Rules<M.BeltState, M.SwapMove> = {
  generate: M.generateSwap,
  legalMoves: (s) => s.crates.flatMap((_, i) => s.crates.slice(i + 1).map((_, k): M.SwapMove => [i, i + 1 + k])),
  apply: (s, [i, j]) => ({ crates: M.swapAt(s.crates, i, j) }),
  cost: () => 1,
  isSolved: (s) => M.isSorted(s.crates),
  solve: Solve.selection,
  target: Solve.minSwaps,
  par: (s) => Solve.minSwaps(s) + 2,
  rivals: (s) => [{ name: 'bubble', moves: Solve.bubble(s) }],
};

export const insertRules: Rules<M.InsertState, M.InsertMove> = {
  generate: M.generateInsert,
  legalMoves: M.insertMoves,
  apply: M.applyInsert,
  cost: (_, m) => ('weigh' in m ? 1 : 0),
  isSolved: (s) => s.done >= s.crates.length,
  solve: Solve.binaryInsertion,
  target: (s) => Solve.insertionBound(s.crates.length),
  par: (s) => Math.ceil(Solve.insertionBound(s.crates.length) * 1.3),
  rivals: (s) => [{ name: 'oneByOne', moves: Solve.linearInsertion(s) }],
};

export const mergeRules: Rules<M.MergeState, M.MergeMove> = {
  generate: M.generateMerge,
  legalMoves: M.mergeMoves,
  apply: M.applyMerge,
  cost: (_, m) => (m === 'rest' ? 0 : 1),
  isSolved: (s) => s.i >= s.a.length && s.j >= s.b.length,
  solve: Solve.merge,
  target: (s) => totalCost(mergeRules, s, Solve.merge(s)),
  par: (s) => totalCost(mergeRules, s, Solve.merge(s)) + 2,
};
