import type { Overlay } from '../../core/level';
import { Rng } from '../../core/rng';
import {
  deliver,
  gap,
  gridDistances,
  gridNeighbours,
  randomTrip,
  roadDistances,
  roadNeighbours,
  tripLeft,
  type GridState,
  type RoadsState,
  type StreetsState,
  type TripState,
} from './model';

/** Shortest path: measure distances from the goal, then always step downhill. */
export function bfsPath(s: GridState): number[] {
  const dist = gridDistances(s, s.goal);
  const path: number[] = [];
  let at = s.at;
  while (at !== s.goal) {
    at = gridNeighbours(s, at).find((j) => dist[j] === dist[at] - 1)!;
    path.push(at);
  }
  return path;
}

/** One picture per BFS wave, up to the wave that reaches the goal. */
export function waves(s: GridState): Overlay[] {
  const dist = gridDistances(s, s.at);
  return Array.from({ length: dist[s.goal] + 1 }, (_, k) => ({
    dist: Object.fromEntries(dist.flatMap((d, i) => (d >= 0 && d <= k ? [[i, d]] : []))),
    frontier: dist.flatMap((d, i) => (d === k ? [i] : [])),
  }));
}

/**
 * Depth-first walk over the streets that still matter, deepest branch last.
 * Every street is walked twice except the ones on that last branch.
 */
export function dfsWalk(s: StreetsState): number[] {
  const next = (node: number, parent: number) =>
    s.edges.flatMap(([a, b], e) => {
      const to = a === node ? b : b === node ? a : -1;
      return to >= 0 && to !== parent ? [{ to, e }] : [];
    });
  /** Depth of the unwalked part below a street, or 0 when nothing is left there. */
  const depth = (node: number, parent: number, e: number): number => {
    const below = Math.max(0, ...next(node, parent).map((c) => depth(c.to, node, c.e)));
    return below > 0 || !s.seen.includes(e) ? below + 1 : 0;
  };
  const walk = (node: number, parent: number, comeBack: boolean): number[] => {
    const branches = next(node, parent)
      .map((c) => ({ ...c, d: depth(c.to, node, c.e) }))
      .filter((c) => c.d > 0)
      .sort((a, b) => a.d - b.d);
    return branches.flatMap((c, i) => {
      const last = !comeBack && i === branches.length - 1;
      return [c.to, ...walk(c.to, node, !last), ...(last ? [] : [node])];
    });
  };
  return walk(s.at, -1, false);
}

export function dijkstraPath(s: RoadsState): number[] {
  const dist = roadDistances(s, s.goal);
  const path: number[] = [];
  let at = s.at;
  while (at !== s.goal) {
    at = roadNeighbours(s, at).find(({ to, w }) => dist[to] + w === dist[at])!.to;
    path.push(at);
  }
  return path;
}

/** One picture per settled junction, nearest first. */
export function settling(s: RoadsState): Overlay[] {
  const dist: Record<number, number> = { [s.at]: 0 };
  const done = new Set<number>();
  const out: Overlay[] = [];
  while (!done.has(s.goal)) {
    const open = Object.keys(dist).map(Number).filter((i) => !done.has(i));
    const i = open.reduce((a, b) => (dist[b] < dist[a] ? b : a));
    done.add(i);
    for (const { to, w } of roadNeighbours(s, i)) if (!done.has(to)) dist[to] = Math.min(dist[to] ?? Infinity, dist[i] + w);
    out.push({ dist: { ...dist }, frontier: Object.keys(dist).map(Number).filter((j) => !done.has(j)) });
  }
  return out;
}

/** Always drive to the nearest address left. */
export function nearestFirst(start: TripState): number[] {
  let s = start;
  const moves: number[] = [];
  while (tripLeft(s).length) {
    const to = tripLeft(s).reduce((a, b) => (gap(s, s.at, b) < gap(s, s.at, a) ? b : a));
    moves.push(to);
    s = deliver(s, to);
  }
  return moves;
}

/** Held-Karp: best order for every subset of addresses. */
export function bestTrip(s: TripState): number[] {
  const left = tripLeft(s);
  const memo = new Map<string, { cost: number; order: number[] }>();
  const go = (at: number, mask: number): { cost: number; order: number[] } => {
    if (mask === 0) return { cost: 0, order: [] };
    const key = `${at}:${mask}`;
    const hit = memo.get(key);
    if (hit) return hit;
    let best = { cost: Infinity, order: [] as number[] };
    left.forEach((to, k) => {
      if (!(mask & (1 << k))) return;
      const rest = go(to, mask & ~(1 << k));
      const cost = gap(s, at, to) + rest.cost;
      if (cost < best.cost) best = { cost, order: [to, ...rest.order] };
    });
    memo.set(key, best);
    return best;
  };
  return go(s.at, (1 << left.length) - 1).order;
}

export function tripCost(s: TripState, order: readonly number[]): number {
  let at = s.at;
  let total = 0;
  for (const to of order) {
    total += gap(s, at, to);
    at = to;
  }
  return total;
}

/** Towns where driving to the nearest address first is provably not the best plan. */
export function generateTrip(seed: number, n: number): TripState {
  const rng = new Rng(seed);
  for (;;) {
    const s = randomTrip(rng, n);
    if (tripCost(s, nearestFirst(s)) >= tripCost(s, bestTrip(s)) + 2) return s;
  }
}
