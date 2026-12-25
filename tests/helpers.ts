import type { Rules } from '../src/core/level';

/**
 * Exhaustive search (uniform-cost) over the real game rules. It knows nothing
 * about any algorithm, so it is an independent judge of every solver.
 */
export function bruteForce<S, M>(rules: Rules<S, M>, start: S, limit = 400_000): number {
  const best = new Map<string, number>([[JSON.stringify(start), 0]]);
  const buckets: S[][] = [[start]];
  let seen = 0;
  for (let cost = 0; cost < buckets.length; cost++) {
    const bucket = buckets[cost] ?? [];
    for (let k = 0; k < bucket.length; k++) {
      const s = bucket[k];
      if (best.get(JSON.stringify(s))! < cost) continue;
      if (rules.isSolved(s)) return cost;
      if (++seen > limit) throw new Error('state space too large');
      for (const m of rules.legalMoves(s)) {
        const next = rules.apply(s, m);
        const total = cost + rules.cost(s, m);
        const key = JSON.stringify(next);
        if (total < (best.get(key) ?? Infinity)) {
          best.set(key, total);
          (buckets[total] ??= []).push(next);
        }
      }
    }
  }
  throw new Error('unsolvable');
}

export const seeds = (count: number, from = 1) => Array.from({ length: count }, (_, i) => from + i);
