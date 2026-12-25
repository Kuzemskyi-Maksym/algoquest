import {
  applyInsert,
  applyMerge,
  cycles,
  type BeltState,
  type InsertMove,
  type InsertState,
  type MergeMove,
  type MergeState,
  type SwapMove,
  swapAt,
} from './model';

/** Bubble sort: every swap removes exactly one inversion, so it is optimal here. */
export function bubble(s: BeltState): SwapMove[] {
  let a = s.crates;
  const moves: SwapMove[] = [];
  for (let end = a.length - 1; end > 0; end--) {
    for (let i = 0; i < end; i++) {
      if (a[i] > a[i + 1]) {
        a = swapAt(a, i, i + 1);
        moves.push([i, i + 1]);
      }
    }
  }
  return moves;
}

/** Selection sort: each swap sends the right crate home, giving n - cycles swaps. */
export function selection(s: BeltState): SwapMove[] {
  let a = s.crates;
  const moves: SwapMove[] = [];
  for (let i = 0; i < a.length; i++) {
    const min = a.indexOf(Math.min(...a.slice(i)));
    if (min !== i) {
      a = swapAt(a, i, min);
      moves.push([i, min]);
    }
  }
  return moves;
}

export function minSwaps(s: BeltState): number {
  return s.crates.length - cycles(s.crates).length;
}

/** Insertion sort that finds each slot by halving. */
export function binaryInsertion(start: InsertState): InsertMove[] {
  let s = start;
  const moves: InsertMove[] = [];
  while (s.done < s.crates.length) {
    const move: InsertMove = s.lo < s.hi ? { weigh: (s.lo + s.hi) >> 1 } : { put: s.lo };
    moves.push(move);
    s = applyInsert(s, move);
  }
  return moves;
}

/** Textbook insertion sort: compare with the neighbour, then the next one, and so on. */
export function linearInsertion(start: InsertState): InsertMove[] {
  let s = start;
  const moves: InsertMove[] = [];
  while (s.done < s.crates.length) {
    const move: InsertMove = s.lo < s.hi ? { weigh: s.hi - 1 } : { put: s.lo };
    moves.push(move);
    s = applyInsert(s, move);
  }
  return moves;
}

/** Fewest weighings that are always enough: ceil(log2(i + 1)) for each new crate. */
export function insertionBound(n: number): number {
  let total = 0;
  for (let i = 1; i < n; i++) total += Math.ceil(Math.log2(i + 1));
  return total;
}

export function merge(start: MergeState): MergeMove[] {
  let s = start;
  const moves: MergeMove[] = [];
  while (s.i < s.a.length || s.j < s.b.length) {
    const move: MergeMove = s.i >= s.a.length || s.j >= s.b.length ? 'rest' : s.a[s.i] <= s.b[s.j] ? 'a' : 'b';
    moves.push(move);
    s = applyMerge(s, move);
  }
  return moves;
}
