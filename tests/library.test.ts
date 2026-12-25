import { describe, expect, it } from 'vitest';
import { totalCost } from '../src/core/replay';
import { found, range, type ShelfState } from '../src/levels/library/model';
import { exactRules, firstRules, linearRules } from '../src/levels/library/rules';
import { binary, decisionTree, halvings, type TreeNode } from '../src/levels/library/solver';
import { seeds } from './helpers';

describe('library solvers', () => {
  it('halving is the best possible worst case (every strategy tried)', () => {
    const worst = [0];
    for (let n = 1; n <= 40; n++) {
      let best = Infinity;
      for (let left = 0; left < n; left++) best = Math.min(best, 1 + Math.max(worst[left], worst[n - 1 - left]));
      worst[n] = best;
      expect(halvings(n)).toBe(best);
    }
  });

  it('binary search meets the target for every book on every shelf size', () => {
    for (let n = 7; n <= 63; n++) {
      const books = Array.from({ length: n }, (_, i) => i * 3 + 1);
      for (const want of books) {
        const s: ShelfState = { kind: 'exact', books, want, opened: [] };
        expect(totalCost(exactRules, s, binary(s))).toBeLessThanOrEqual(halvings(n));
      }
    }
  });

  it('finds the first copy, not just any copy', () => {
    for (const seed of seeds(500)) {
      const s = firstRules.generate(seed, 8 + (seed % 30));
      const end = firstRules.solve(s).reduce(firstRules.apply, s);
      expect(found(end)).toBe(true);
      expect(range(end)[0]).toBe(s.books.indexOf(s.want));
      expect(end.opened.length).toBeLessThanOrEqual(firstRules.target(s));
    }
  });

  it('a systematic scan never opens a book twice', () => {
    for (const seed of seeds(200)) {
      const s = linearRules.generate(seed, 12);
      const moves = linearRules.solve(s);
      expect(new Set(moves).size).toBe(moves.length);
      expect(moves.length).toBeLessThanOrEqual(linearRules.target(s));
    }
  });

  it('decision tree holds every position once and is as deep as the bound', () => {
    const walk = (t?: TreeNode): number[] => (t ? [...walk(t.left), t.mid, ...walk(t.right)] : []);
    const deep = (t?: TreeNode): number => (t ? 1 + Math.max(deep(t.left), deep(t.right)) : 0);
    expect(walk(decisionTree(0, 14))).toEqual(Array.from({ length: 15 }, (_, i) => i));
    expect(deep(decisionTree(0, 99))).toBe(halvings(100));
  });
});
