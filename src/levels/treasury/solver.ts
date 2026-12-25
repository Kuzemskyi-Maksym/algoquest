import type { CoinState, JobsState, PackMove, PackState } from './model';

/** fewest[a] = fewest coins that make amount a. */
export function coinTable(coins: readonly number[], amount: number): number[] {
  const fewest = [0];
  for (let a = 1; a <= amount; a++) fewest[a] = 1 + Math.min(...coins.filter((c) => c <= a).map((c) => fewest[a - c]));
  return fewest;
}

export function bestCoins(s: CoinState): number[] {
  const fewest = coinTable(s.coins, s.left);
  const out: number[] = [];
  for (let a = s.left; a > 0; ) {
    const coin = [...s.coins].reverse().find((c) => c <= a && fewest[a - c] === fewest[a] - 1)!;
    out.push(coin);
    a -= coin;
  }
  return out;
}

export function greedyCoins(s: CoinState): number[] {
  const out: number[] = [];
  for (let a = s.left; a > 0; ) {
    const coin = Math.max(...s.coins.filter((c) => c <= a));
    out.push(coin);
    a -= coin;
  }
  return out;
}

export function valueOf(s: Pick<PackState, 'items'>, taken: readonly number[]): number {
  return taken.reduce((sum, i) => sum + s.items[i][1], 0);
}

/** 0/1 knapsack table over capacity, then walked backwards to recover the set. */
export function packBest(s: Pick<PackState, 'items' | 'capacity'>): number[] {
  const best = [Array<number>(s.capacity + 1).fill(0)];
  s.items.forEach(([w, v], i) => {
    best.push(best[i].map((skip, c) => (c >= w ? Math.max(skip, best[i][c - w] + v) : skip)));
  });
  const taken: number[] = [];
  let c = s.capacity;
  for (let i = s.items.length; i > 0; i--) {
    if (best[i][c] !== best[i - 1][c]) {
      taken.push(i - 1);
      c -= s.items[i - 1][0];
    }
  }
  return taken.reverse();
}

/** Best value per kilo first, skipping what no longer fits. */
export function packByRatio(s: Pick<PackState, 'items' | 'capacity'>): number[] {
  const order = s.items.map(([w, v], i) => ({ w, i, r: v / w })).sort((a, b) => b.r - a.r || a.i - b.i);
  const out: number[] = [];
  let room = s.capacity;
  for (const { w, i } of order) {
    if (w > room) continue;
    room -= w;
    out.push(i);
  }
  return out;
}

function pickJobs(s: Pick<JobsState, 'jobs'>, order: (a: [number, number], b: [number, number]) => number): number[] {
  const out: number[] = [];
  const byRule = s.jobs.map((_, i) => i).sort((a, b) => order(s.jobs[a], s.jobs[b]) || a - b);
  let free = 0;
  for (const i of byRule) {
    const [start, end] = s.jobs[i];
    if (start >= free) {
      out.push(i);
      free = end;
    }
  }
  return out;
}

/** Greedy that is provably optimal: always take the job that ends first. */
export const mostJobs = (s: Pick<JobsState, 'jobs'>) => pickJobs(s, (a, b) => a[1] - b[1]);
/** Greedy that is not: take the job that starts first. */
export const earliestStart = (s: Pick<JobsState, 'jobs'>) => pickJobs(s, (a, b) => a[0] - b[0]);

/** Moves that turn the current choice into `goal`: put things back first, then add. */
export function choose(taken: readonly number[], goal: readonly number[]): PackMove[] {
  return [...taken.filter((i) => !goal.includes(i)), ...goal.filter((i) => !taken.includes(i)), 'done'];
}
