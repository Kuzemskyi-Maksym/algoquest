import { found, range, type ShelfState } from './model';

const open = (s: ShelfState, i: number): ShelfState => ({ ...s, opened: [...s.opened, i] });

/** Left to right, skipping books that were already checked. */
export function scan(start: ShelfState): number[] {
  const moves: number[] = [];
  let s = start;
  for (let i = 0; i < s.books.length && !found(s); i++) {
    if (s.opened.includes(i)) continue;
    moves.push(i);
    s = open(s, i);
  }
  return moves;
}

export function binary(start: ShelfState): number[] {
  const moves: number[] = [];
  let s = start;
  while (!found(s)) {
    const [lo, hi] = range(s);
    const mid = (lo + hi) >> 1;
    moves.push(mid);
    s = open(s, mid);
  }
  return moves;
}

/** ceil(log2(n + 1)): halving never needs more, whatever the answer is. */
export function halvings(n: number): number {
  return Math.ceil(Math.log2(n + 1));
}

export interface TreeNode {
  mid: number;
  depth: number;
  left?: TreeNode;
  right?: TreeNode;
}

/**
 * Every question binary search could ask on this shelf. Looking for the first
 * copy keeps the middle book in play, so its tree is slightly different.
 */
export function decisionTree(lo: number, hi: number, first = false, depth = 0): TreeNode | undefined {
  if (first ? lo >= hi : lo > hi) return undefined;
  const mid = (lo + hi) >> 1;
  return {
    mid,
    depth,
    left: decisionTree(lo, first ? mid : mid - 1, first, depth + 1),
    right: decisionTree(mid + 1, hi, first, depth + 1),
  };
}
