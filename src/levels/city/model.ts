import { Rng } from '../../core/rng';

/* ---------- 1. Grid of blocks: fewest steps ---------- */

export interface GridState {
  side: number;
  /** 1 = building, 0 = street. */
  walls: number[];
  at: number;
  goal: number;
}

export function gridNeighbours(s: Pick<GridState, 'side' | 'walls'>, i: number): number[] {
  const x = i % s.side;
  const y = Math.floor(i / s.side);
  const out: number[] = [];
  if (y > 0) out.push(i - s.side);
  if (x < s.side - 1) out.push(i + 1);
  if (y < s.side - 1) out.push(i + s.side);
  if (x > 0) out.push(i - 1);
  return out.filter((j) => !s.walls[j]);
}

export function gridDistances(s: Pick<GridState, 'side' | 'walls'>, from: number): number[] {
  const dist = Array<number>(s.walls.length).fill(-1);
  dist[from] = 0;
  const queue = [from];
  for (const i of queue) {
    for (const j of gridNeighbours(s, i)) {
      if (dist[j] < 0) {
        dist[j] = dist[i] + 1;
        queue.push(j);
      }
    }
  }
  return dist;
}

const manhattan = (side: number, a: number, b: number) =>
  Math.abs((a % side) - (b % side)) + Math.abs(Math.floor(a / side) - Math.floor(b / side));

/** The goal is reachable, and the direct way is blocked: a detour is required. */
export function generateGrid(seed: number, side: number): GridState {
  const rng = new Rng(seed);
  for (let attempt = 0; attempt < 500; attempt++) {
    const walls = Array.from({ length: side * side }, () => (rng.next() < 0.32 ? 1 : 0));
    const at = rng.int(0, side - 1) * side;
    walls[at] = 0;
    const dist = gridDistances({ side, walls }, at);
    const goals = dist
      .map((d, i) => ({ d, i }))
      .filter(({ d, i }) => d >= side && d >= manhattan(side, at, i) + 2);
    if (goals.length) return { side, walls, at, goal: rng.pick(goals).i };
  }
  // One wall with a gap at the bottom: always solvable, always a detour.
  const wall = Math.floor(side / 2);
  const walls = Array.from({ length: side * side }, (_, i) => (i % side === wall && i < side * (side - 1) ? 1 : 0));
  return { side, walls, at: 0, goal: side - 1 };
}

/* ---------- Graphs drawn on a lattice ---------- */

export interface Lattice {
  cols: number;
  /** Lattice cell of each junction. */
  cells: number[];
}

export const adjacentCells = (cols: number, a: number, b: number) =>
  (Math.abs(a - b) === 1 && Math.floor(a / cols) === Math.floor(b / cols)) || Math.abs(a - b) === cols;

/* ---------- 2. Dead-end district: walk every street ---------- */

export interface StreetsState extends Lattice {
  edges: [number, number][];
  at: number;
  /** Streets already walked (indices, ascending). */
  seen: number[];
}

/** Random tree of streets. Several dead ends, and the order you take them in matters. */
export function generateStreets(seed: number, n: number): StreetsState {
  const rng = new Rng(seed);
  const cols = 4;
  const rows = 4;
  for (;;) {
    const cells = [rng.int(0, cols * rows - 1)];
    const edges: [number, number][] = [];
    while (cells.length < n) {
      const from = rng.int(0, cells.length - 1);
      const free = Array.from({ length: cols * rows }, (_, c) => c).filter((c) => !cells.includes(c) && adjacentCells(cols, cells[from], c));
      if (!free.length) continue;
      edges.push([from, cells.length]);
      cells.push(rng.pick(free));
    }
    const degree = cells.map((_, i) => edges.filter((e) => e.includes(i)).length);
    const starts = degree.map((d, i) => ({ d, i })).filter(({ d, i }) => d >= 2 && unevenBranches(edges, i));
    if (starts.length) return { cols, cells, edges, at: rng.pick(starts).i, seen: [] };
  }
}

function depthFrom(edges: [number, number][], node: number, parent: number): number {
  let best = 0;
  for (const [a, b] of edges) {
    const next = a === node ? b : b === node ? a : -1;
    if (next >= 0 && next !== parent) best = Math.max(best, 1 + depthFrom(edges, next, node));
  }
  return best;
}

function unevenBranches(edges: [number, number][], root: number): boolean {
  const depths = edges.filter((e) => e.includes(root)).map(([a, b]) => depthFrom(edges, a === root ? b : a, root));
  return Math.max(...depths) > Math.min(...depths);
}

export function streetMoves(s: StreetsState): number[] {
  return s.edges.flatMap(([a, b]) => (a === s.at ? [b] : b === s.at ? [a] : []));
}

export function walkStreet(s: StreetsState, to: number): StreetsState {
  const edge = s.edges.findIndex(([a, b]) => (a === s.at && b === to) || (b === s.at && a === to));
  return { ...s, at: to, seen: s.seen.includes(edge) ? s.seen : [...s.seen, edge].sort((x, y) => x - y) };
}

/* ---------- 3. Roads with travel times ---------- */

export interface RoadsState extends Lattice {
  edges: [number, number, number][];
  at: number;
  goal: number;
}

export function roadNeighbours(s: Pick<RoadsState, 'edges'>, i: number): { to: number; w: number }[] {
  return s.edges.flatMap(([a, b, w]) => (a === i ? [{ to: b, w }] : b === i ? [{ to: a, w }] : []));
}

/** Fewest roads first, minutes second: the best route among those with the fewest roads. */
export function fewestRoads(s: RoadsState): { path: number[]; cost: number } {
  const best = new Map<number, { hops: number; cost: number; path: number[] }>([[s.at, { hops: 0, cost: 0, path: [] }]]);
  let layer = [s.at];
  while (layer.length) {
    const next = new Set<number>();
    for (const i of layer) {
      const here = best.get(i)!;
      for (const { to, w } of roadNeighbours(s, i)) {
        const old = best.get(to);
        const cost = here.cost + w;
        if (!old || (old.hops === here.hops + 1 && cost < old.cost)) {
          best.set(to, { hops: here.hops + 1, cost, path: [...here.path, to] });
          next.add(to);
        }
      }
    }
    layer = [...next];
  }
  return best.get(s.goal)!;
}

/** The route with the fewest roads is never the fastest one. */
export function generateRoads(seed: number, n: number): RoadsState {
  const rng = new Rng(seed);
  const cols = Math.ceil(Math.sqrt(n));
  const cells = Array.from({ length: n }, (_, i) => i);
  const pairs = cells.flatMap((a) => cells.slice(a + 1).filter((b) => adjacentCells(cols, a, b)).map((b): [number, number] => [a, b]));
  for (let attempt = 0; attempt < 400; attempt++) {
    const edges = pairs.filter(() => rng.next() < 0.9).map(([a, b]): [number, number, number] => [a, b, rng.int(1, 9)]);
    const s: RoadsState = { cols, cells, edges, at: 0, goal: n - 1 };
    const dist = roadDistances(s, 0);
    if (dist.some((d) => d === Infinity)) continue;
    if (fewestRoads(s).cost > dist[n - 1]) return s;
  }
  // A zigzag of 1-minute streets: more roads than the direct way, but far quicker.
  const quick = new Set([`0-${cols}`, `${cols}-${cols + 1}`, `1-${cols + 1}`, '1-2', `2-${cols + 2}`]);
  return { cols, cells, edges: pairs.map(([a, b]) => [a, b, quick.has(`${a}-${b}`) ? 1 : 9]), at: 0, goal: cols + 2 };
}

/** Plain O(n^2) Dijkstra: distances from one junction. */
export function roadDistances(s: Pick<RoadsState, 'edges' | 'cells'>, from: number): number[] {
  const near: { to: number; w: number }[][] = s.cells.map(() => []);
  for (const [a, b, w] of s.edges) {
    near[a].push({ to: b, w });
    near[b].push({ to: a, w });
  }
  const dist = s.cells.map(() => Infinity);
  const done = s.cells.map(() => false);
  dist[from] = 0;
  for (;;) {
    let i = -1;
    for (let k = 0; k < dist.length; k++) if (!done[k] && dist[k] < Infinity && (i < 0 || dist[k] < dist[i])) i = k;
    if (i < 0) return dist;
    done[i] = true;
    for (const { to, w } of near[i]) dist[to] = Math.min(dist[to], dist[i] + w);
  }
}

/* ---------- 4. Several deliveries ---------- */

export const FIELD = { w: 20, h: 14 };

export interface TripState {
  /** Point 0 is the depot; the rest are addresses. */
  points: [number, number][];
  at: number;
  /** Delivered addresses, ascending. */
  done: number[];
}

export function gap(s: Pick<TripState, 'points'>, a: number, b: number): number {
  const [p, q] = [s.points[a], s.points[b]];
  return Math.round(Math.hypot(p[0] - q[0], p[1] - q[1]));
}

export function tripLeft(s: TripState): number[] {
  return s.points.map((_, i) => i).filter((i) => i > 0 && !s.done.includes(i));
}

export function deliver(s: TripState, to: number): TripState {
  return { ...s, at: to, done: [...s.done, to].sort((a, b) => a - b) };
}

export function randomTrip(rng: Rng, n: number): TripState {
  const points: [number, number][] = [];
  for (let tries = 0; points.length < n + 1; tries++) {
    const p: [number, number] = [rng.int(0, FIELD.w), rng.int(0, FIELD.h)];
    // Relax the spacing if the field gets crowded.
    const space = tries < 300 ? 4 : 2;
    if (points.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) >= space)) points.push(p);
  }
  return { points, at: 0, done: [] };
}
