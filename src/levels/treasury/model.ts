import { Rng } from '../../core/rng';
import { coinTable, earliestStart, greedyCoins, mostJobs, packBest, packByRatio, valueOf } from './solver';

export interface CoinState {
  coins: number[];
  left: number;
  /** Coins paid so far, ascending. */
  paid: number[];
}

/** Coin systems where "largest coin first" pays too many coins. */
export function generateCoins(seed: number, n: number): CoinState {
  const rng = new Rng(seed);
  for (let attempt = 0; attempt < 400; attempt++) {
    const coins = [1, ...rng.distinct(3, 3, Math.max(8, Math.floor(n * 0.7)))];
    const s: CoinState = { coins, left: n, paid: [] };
    const best = coinTable(coins, n)[n];
    if (best >= 2 && best <= 6 && greedyCoins(s).length > best) return s;
  }
  const half = Math.floor(n / 2);
  return { coins: [1, half, half + 1], left: half * 2, paid: [] };
}

export interface PackState {
  capacity: number;
  /** [weight, value] */
  items: [number, number][];
  taken: number[];
  closed: boolean;
}
export type PackMove = number | 'done';

/** Taking the best value per kilo first is never good enough here. */
export function generatePack(seed: number, n: number): PackState {
  const rng = new Rng(seed);
  for (let attempt = 0; attempt < 600; attempt++) {
    const items = Array.from({ length: n }, (): [number, number] => [rng.int(2, 9), rng.int(3, 20)]);
    const weight = items.reduce((sum, [w]) => sum + w, 0);
    const s: PackState = { capacity: Math.round(weight * 0.5), items, taken: [], closed: false };
    if (valueOf(s, packByRatio(s)) < valueOf(s, packBest(s))) return s;
  }
  const filler = Array.from({ length: n - 3 }, (): [number, number] => [9, 3]);
  return { capacity: 10, items: [[6, 13], [5, 10], [5, 10], ...filler], taken: [], closed: false };
}

export function packWeight(s: PackState): number {
  return s.taken.reduce((sum, i) => sum + s.items[i][0], 0);
}

export interface JobsState {
  /** [start, end) in hours */
  jobs: [number, number][];
  taken: number[];
  closed: boolean;
}

export const DAY = 16;

export function clash(a: [number, number], b: [number, number]): boolean {
  return a[0] < b[1] && b[0] < a[1];
}

/** "Take whatever starts first" always loses a job here. */
export function generateJobs(seed: number, n: number): JobsState {
  const rng = new Rng(seed);
  for (let attempt = 0; attempt < 600; attempt++) {
    const jobs = Array.from({ length: n }, (): [number, number] => {
      const start = rng.int(0, DAY - 2);
      return [start, Math.min(DAY, start + rng.int(2, 7))];
    }).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const s: JobsState = { jobs, taken: [], closed: false };
    const best = mostJobs(s).length;
    if (best >= 3 && earliestStart(s).length < best) return s;
  }
  const jobs: [number, number][] = [[0, 15], [1, 3], [4, 6], [7, 9], ...Array.from({ length: n - 4 }, (): [number, number] => [2, 14])];
  return { jobs, taken: [], closed: false };
}

export function toggle(taken: number[], i: number): number[] {
  return taken.includes(i) ? taken.filter((k) => k !== i) : [...taken, i].sort((a, b) => a - b);
}
