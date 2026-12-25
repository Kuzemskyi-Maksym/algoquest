import { Rng } from '../../core/rng';

export type FindKind = 'linear' | 'exact' | 'guess' | 'first';

/** A shelf of closed books and the number we want. `opened` holds positions in order. */
export interface ShelfState {
  kind: FindKind;
  books: number[];
  want: number;
  opened: number[];
}

/** Unsorted shelf. The book is never among the first two, so luck rarely helps. */
export function generateLinear(seed: number, n: number): ShelfState {
  const rng = new Rng(seed);
  const books = rng.shuffle(rng.distinct(n, 1, 99));
  return { kind: 'linear', books, want: books[rng.int(2, n - 1)], opened: [] };
}

export function generateExact(seed: number, n: number): ShelfState {
  const rng = new Rng(seed);
  const books = rng.distinct(n, 1, Math.max(99, n * 6));
  return { kind: 'exact', books, want: rng.pick(books), opened: [] };
}

export function generateGuess(seed: number, n: number): ShelfState {
  const books = Array.from({ length: n }, (_, i) => i + 1);
  return { kind: 'guess', books, want: new Rng(seed).int(1, n), opened: [] };
}

/** Sorted shelf with several copies of the wanted book. */
export function generateFirst(seed: number, n: number): ShelfState {
  const rng = new Rng(seed);
  const copies = rng.int(3, Math.max(3, Math.floor(n / 3)));
  const from = rng.int(0, n - copies);
  const values = rng.distinct(n - copies + 1, 1, 99);
  const want = values[from];
  const books = [...values.slice(0, from), ...Array<number>(copies).fill(want), ...values.slice(from + 1)];
  return { kind: 'first', books, want, opened: [] };
}

/** Positions (both ends included) where the answer can still be, judging by the opened books. */
export function range(s: ShelfState): [number, number] {
  let lo = 0;
  let hi = s.books.length - 1;
  for (const i of s.opened) {
    const v = s.books[i];
    if (v < s.want) lo = Math.max(lo, i + 1);
    else if (v > s.want) hi = Math.min(hi, s.kind === 'first' ? i : i - 1);
    else if (s.kind === 'first') hi = Math.min(hi, i);
    else [lo, hi] = [i, i];
  }
  return [lo, hi];
}

export function found(s: ShelfState): boolean {
  if (s.kind === 'first') {
    const [lo, hi] = range(s);
    return lo === hi;
  }
  return s.books[s.opened[s.opened.length - 1]] === s.want;
}

export function openable(s: ShelfState): number[] {
  if (found(s)) return [];
  // On the unsorted shelf books close again, so nothing stops you repeating yourself.
  const shut = s.kind === 'linear' ? s.opened.slice(-1) : s.opened;
  return s.books.map((_, i) => i).filter((i) => !shut.includes(i));
}
