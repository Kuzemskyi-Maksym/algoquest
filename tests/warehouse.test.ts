import { describe, expect, it } from 'vitest';
import { totalCost } from '../src/core/replay';
import { cycles, inversions } from '../src/levels/warehouse/model';
import { adjacentRules, insertRules, mergeRules, swapRules } from '../src/levels/warehouse/rules';
import { insertionBound } from '../src/levels/warehouse/solver';
import { bruteForce, seeds } from './helpers';

describe('warehouse solvers match exhaustive search', () => {
  it('bubble sort uses the fewest neighbour swaps', () => {
    for (const seed of seeds(25)) {
      const s = adjacentRules.generate(seed, 5 + (seed % 2));
      const best = bruteForce(adjacentRules, s);
      expect(inversions(s.crates)).toBe(best);
      expect(totalCost(adjacentRules, s, adjacentRules.solve(s))).toBe(best);
      expect(adjacentRules.target(s)).toBe(best);
    }
  });

  it('n minus cycles is the fewest free swaps', () => {
    for (const seed of seeds(25)) {
      const s = swapRules.generate(seed, 5 + (seed % 2));
      const best = bruteForce(swapRules, s);
      expect(totalCost(swapRules, s, swapRules.solve(s))).toBe(best);
      expect(swapRules.target(s)).toBe(best);
    }
  });

  it('merging needs exactly the reference number of comparisons', () => {
    // Jams only add cost, so cap the search by ignoring jammed states.
    const noJams = { ...mergeRules, legalMoves: (s: Parameters<typeof mergeRules.legalMoves>[0]) => (s.jams ? [] : mergeRules.legalMoves(s)) };
    for (const seed of seeds(40)) {
      const s = mergeRules.generate(seed, 8);
      expect(totalCost(mergeRules, s, mergeRules.solve(s))).toBe(bruteForce(noJams, s));
    }
  });

  it('binary insertion hits the best possible worst case', () => {
    // worst[k]: weighings needed when k slots are possible, by trying every strategy.
    const worst = [0, 0];
    for (let k = 2; k <= 12; k++) {
      let best = Infinity;
      for (let left = 1; left < k; left++) best = Math.min(best, 1 + Math.max(worst[left], worst[k - left]));
      worst[k] = best;
    }
    for (let n = 2; n <= 11; n++) {
      let total = 0;
      for (let i = 1; i < n; i++) total += worst[i + 1];
      expect(insertionBound(n)).toBe(total);
    }
    for (const seed of seeds(200)) {
      const s = insertRules.generate(seed, 8);
      expect(totalCost(insertRules, s, insertRules.solve(s))).toBeLessThanOrEqual(insertRules.target(s));
    }
  });

  it('counts cycles', () => {
    expect(cycles([2, 1, 3])).toHaveLength(2);
    expect(cycles([3, 1, 2])).toHaveLength(1);
  });
});
