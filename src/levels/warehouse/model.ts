import { Rng } from '../../core/rng';

/** Belt of crates; the value is the weight. */
export interface BeltState {
  crates: number[];
}
export type SwapMove = [number, number];

export function isSorted(a: readonly number[]): boolean {
  return a.every((v, i) => i === 0 || a[i - 1] <= v);
}

export function swapAt(a: readonly number[], i: number, j: number): number[] {
  const out = [...a];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

export function inversions(a: readonly number[]): number {
  let count = 0;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) count++;
  return count;
}

/** Cycles of the permutation that sorts `a` (weights are distinct). */
export function cycles(a: readonly number[]): number[][] {
  const sorted = [...a].sort((x, y) => x - y);
  const home = a.map((v) => sorted.indexOf(v));
  const seen = new Set<number>();
  const out: number[][] = [];
  for (let i = 0; i < a.length; i++) {
    if (seen.has(i)) continue;
    const cycle: number[] = [];
    for (let j = i; !seen.has(j); j = home[j]) {
      seen.add(j);
      cycle.push(j);
    }
    out.push(cycle);
  }
  return out;
}

/** A belt that is neither nearly sorted nor hopelessly long to fix. */
export function generateAdjacent(seed: number, n: number): BeltState {
  const rng = new Rng(seed);
  const weights = rng.distinct(n, 1, Math.max(20, n * 4));
  const lo = n - 1;
  const hi = Math.max(lo, Math.floor((n * (n - 1)) / 3));
  let crates = weights;
  for (let i = 0; i < 400; i++) {
    crates = rng.shuffle(weights);
    const inv = inversions(crates);
    if (inv >= lo && inv <= hi) return { crates };
  }
  // Rotation has exactly n - 1 inversions, so the promise always holds.
  return { crates: [weights[n - 1], ...weights.slice(0, -1)] };
}

/** At least two separate cycles: careless swaps then cost extra. */
export function generateSwap(seed: number, n: number): BeltState {
  const rng = new Rng(seed);
  const weights = rng.distinct(n, 1, Math.max(20, n * 4));
  for (let i = 0; i < 400; i++) {
    const crates = rng.shuffle(weights);
    const real = cycles(crates).filter((c) => c.length > 1);
    if (real.length >= 2 && real.some((c) => c.length > 2)) return { crates };
  }
  return { crates: [weights[1], weights[2], weights[0], ...weights.slice(3, n - 2), weights[n - 1], weights[n - 2]] };
}

/**
 * Insertion with sealed crates. `crates[0..done)` is sorted; the crate at
 * `done` is in the robot's arm. `lo..hi` are the slots it may still belong to.
 */
export interface InsertState {
  crates: number[];
  done: number;
  lo: number;
  hi: number;
  /** Crates already weighed against the one in the arm. */
  weighed: number[];
}
export type InsertMove = { weigh: number } | { put: number };

export function generateInsert(seed: number, n: number): InsertState {
  const rng = new Rng(seed);
  const weights = rng.distinct(n, 1, Math.max(30, n * 5));
  let crates = rng.shuffle(weights);
  while (isSorted(crates)) crates = rng.shuffle(weights);
  return { crates, done: 1, lo: 0, hi: 1, weighed: [] };
}

export function insertMoves(s: InsertState): InsertMove[] {
  if (s.done >= s.crates.length) return [];
  const out: InsertMove[] = [];
  for (let i = 0; i < s.done; i++) if (!s.weighed.includes(i)) out.push({ weigh: i });
  if (s.lo === s.hi) out.push({ put: s.lo });
  return out;
}

export function applyInsert(s: InsertState, m: InsertMove): InsertState {
  if ('weigh' in m) {
    const heavier = s.crates[s.done] > s.crates[m.weigh];
    return {
      ...s,
      lo: heavier ? Math.max(s.lo, m.weigh + 1) : s.lo,
      hi: heavier ? s.hi : Math.min(s.hi, m.weigh),
      weighed: [...s.weighed, m.weigh],
    };
  }
  const crates = [...s.crates];
  const [held] = crates.splice(s.done, 1);
  crates.splice(m.put, 0, held);
  const done = s.done + 1;
  return { crates, done, lo: 0, hi: done, weighed: [] };
}

/** Two sorted belts feeding one truck; only the front crates are visible. */
export interface MergeState {
  a: number[];
  b: number[];
  i: number;
  j: number;
  out: number[];
  /** Crates sent out of order: each one jams the belt and is put back. */
  jams: number;
}
export type MergeMove = 'a' | 'b' | 'rest';

export function generateMerge(seed: number, n: number): MergeState {
  const rng = new Rng(seed);
  const weights = rng.distinct(n, 1, Math.max(30, n * 4));
  const half = Math.floor(n / 2);
  for (;;) {
    const mixed = rng.shuffle(weights);
    const a = mixed.slice(0, half).sort((x, y) => x - y);
    const b = mixed.slice(half).sort((x, y) => x - y);
    // Leave at least two crates for the free ride at the end.
    const tail = Math.max(a.filter((v) => v > b[b.length - 1]).length, b.filter((v) => v > a[a.length - 1]).length);
    if (tail >= 2) return { a, b, i: 0, j: 0, out: [], jams: 0 };
  }
}

export function mergeMoves(s: MergeState): MergeMove[] {
  const moves: MergeMove[] = [];
  const hasA = s.i < s.a.length;
  const hasB = s.j < s.b.length;
  if (hasA) moves.push('a');
  if (hasB) moves.push('b');
  if (hasA !== hasB) moves.push('rest');
  return moves;
}

export function applyMerge(s: MergeState, m: MergeMove): MergeState {
  if (m === 'rest') {
    return { ...s, out: [...s.out, ...s.a.slice(s.i), ...s.b.slice(s.j)], i: s.a.length, j: s.b.length };
  }
  const mine = m === 'a' ? s.a[s.i] : s.b[s.j];
  const other = m === 'a' ? s.b[s.j] : s.a[s.i];
  if (other !== undefined && mine > other) return { ...s, jams: s.jams + 1 };
  return m === 'a' ? { ...s, i: s.i + 1, out: [...s.out, mine] } : { ...s, j: s.j + 1, out: [...s.out, mine] };
}
