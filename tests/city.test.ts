import { describe, expect, it } from 'vitest';
import { totalCost } from '../src/core/replay';
import { fewestRoads } from '../src/levels/city/model';
import { gridRules, roadsRules, streetsRules, tripRules } from '../src/levels/city/rules';
import { bruteForce, seeds } from './helpers';

describe('city solvers match exhaustive search', () => {
  it('BFS path is shortest', () => {
    for (const seed of seeds(40)) {
      const s = gridRules.generate(seed, 5 + (seed % 5));
      const best = bruteForce(gridRules, s);
      expect(gridRules.target(s)).toBe(best);
      expect(gridRules.overlays!(s)).toHaveLength(best + 1);
    }
  });

  it('DFS with the deepest branch last is the shortest full walk', () => {
    for (const seed of seeds(40)) {
      const s = streetsRules.generate(seed, 6 + (seed % 5));
      expect(streetsRules.target(s)).toBe(bruteForce(streetsRules, s));
    }
  });

  it('the DFS hint stays optimal from the middle of a messy walk', () => {
    for (const seed of seeds(30)) {
      let s = streetsRules.generate(seed, 8);
      for (let k = 0; k < 4 && !streetsRules.isSolved(s); k++) {
        const moves = streetsRules.legalMoves(s);
        s = streetsRules.apply(s, moves[(seed + k) % moves.length]);
      }
      expect(streetsRules.solve(s).length).toBe(bruteForce(streetsRules, s));
    }
  });

  it('Dijkstra is fastest, and fewest roads is not', () => {
    for (const seed of seeds(60)) {
      const s = roadsRules.generate(seed, 6 + (seed % 11));
      const best = bruteForce(roadsRules, s);
      expect(roadsRules.target(s)).toBe(best);
      expect(totalCost(roadsRules, s, roadsRules.solve(s))).toBe(best);
      const direct = fewestRoads(s);
      expect(totalCost(roadsRules, s, direct.path)).toBe(direct.cost);
      expect(direct.cost).toBeGreaterThan(best);
    }
  });

  it('Held-Karp is the best delivery order, and nearest-first is not', () => {
    for (const seed of seeds(30)) {
      const s = tripRules.generate(seed, 4 + (seed % 3));
      const best = bruteForce(tripRules, s);
      expect(tripRules.target(s)).toBe(best);
      expect(tripRules.par(s)).toBeGreaterThan(best);
    }
  });
});
