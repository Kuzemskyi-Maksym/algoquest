import type { Rules } from '../../core/level';
import * as M from './model';
import * as Solve from './solver';

export const coinRules: Rules<M.CoinState, number> = {
  generate: M.generateCoins,
  legalMoves: (s) => s.coins.filter((c) => c <= s.left),
  apply: (s, c) => ({ ...s, left: s.left - c, paid: [...s.paid, c].sort((a, b) => a - b) }),
  cost: () => 1,
  isSolved: (s) => s.left === 0,
  solve: Solve.bestCoins,
  target: (s) => Solve.bestCoins(s).length,
  par: (s) => Solve.greedyCoins(s).length,
  rivals: (s) => [{ name: 'largest', moves: Solve.greedyCoins(s) }],
};

const total = (s: M.PackState) => s.items.reduce((sum, [, v]) => sum + v, 0);

/** Score = value left behind, so that lower is better like everywhere else. */
export const packRules: Rules<M.PackState, M.PackMove> = {
  generate: M.generatePack,
  legalMoves: (s) => {
    if (s.closed) return [];
    const room = s.capacity - M.packWeight(s);
    return [...s.items.flatMap(([w], i) => (s.taken.includes(i) || w <= room ? [i] : [])), 'done'];
  },
  apply: (s, m) => (m === 'done' ? { ...s, closed: true } : { ...s, taken: M.toggle(s.taken, m) }),
  cost: (s, m) => (m === 'done' ? total(s) - Solve.valueOf(s, s.taken) : 0),
  isSolved: (s) => s.closed,
  solve: (s) => (s.closed ? [] : Solve.choose(s.taken, Solve.packBest(s))),
  target: (s) => total(s) - Solve.valueOf(s, Solve.packBest(s)),
  par: (s) => total(s) - Solve.valueOf(s, Solve.packByRatio(s)),
  rivals: (s) => [{ name: 'ratio', moves: Solve.choose([], Solve.packByRatio(s)) }],
};

/** Score = jobs turned down. */
export const jobsRules: Rules<M.JobsState, M.PackMove> = {
  generate: M.generateJobs,
  legalMoves: (s) => {
    if (s.closed) return [];
    const free = (i: number) => s.taken.every((k) => !M.clash(s.jobs[i], s.jobs[k]));
    return [...s.jobs.flatMap((_, i) => (s.taken.includes(i) || free(i) ? [i] : [])), 'done'];
  },
  apply: (s, m) => (m === 'done' ? { ...s, closed: true } : { ...s, taken: M.toggle(s.taken, m) }),
  cost: (s, m) => (m === 'done' ? s.jobs.length - s.taken.length : 0),
  isSolved: (s) => s.closed,
  solve: (s) => (s.closed ? [] : Solve.choose(s.taken, Solve.mostJobs(s))),
  target: (s) => s.jobs.length - Solve.mostJobs(s).length,
  par: (s) => s.jobs.length - Solve.mostJobs(s).length + 1,
  rivals: (s) => [{ name: 'start', moves: Solve.choose([], Solve.earliestStart(s)) }],
};
