import { describe, expect, it } from 'vitest';
import { totalCost } from '../src/core/replay';
import { coinRules, jobsRules, packRules } from '../src/levels/treasury/rules';
import { bruteForce, seeds } from './helpers';

describe('treasury solvers match exhaustive search', () => {
  it('coin table beats the greedy cashier', () => {
    for (const seed of seeds(40)) {
      const s = coinRules.generate(seed, 12 + (seed % 20));
      const best = bruteForce(coinRules, s);
      expect(coinRules.target(s)).toBe(best);
      expect(coinRules.par(s)).toBeGreaterThan(best);
    }
  });

  it('knapsack table beats value per kilo', () => {
    for (const seed of seeds(40)) {
      const s = packRules.generate(seed, 4 + (seed % 5));
      const best = bruteForce(packRules, s);
      expect(packRules.target(s)).toBe(best);
      expect(totalCost(packRules, s, packRules.solve(s))).toBe(best);
      expect(packRules.par(s)).toBeGreaterThan(best);
    }
  });

  it('earliest finish is optimal, earliest start is not', () => {
    for (const seed of seeds(40)) {
      const s = jobsRules.generate(seed, 6 + (seed % 5));
      const best = bruteForce(jobsRules, s);
      expect(jobsRules.target(s)).toBe(best);
      expect(totalCost(jobsRules, s, jobsRules.rivals!(s)[0].moves)).toBeGreaterThan(best);
    }
  });
});
