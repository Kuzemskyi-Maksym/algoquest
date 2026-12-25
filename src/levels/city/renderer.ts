import type { Dir, Sprite } from '../../engine/sprite';
import type { View } from '../view';
import { FIELD, gap, gridNeighbours, roadNeighbours, streetMoves, tripLeft, type GridState, type Lattice, type RoadsState, type StreetsState, type TripState } from './model';

const STEP: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export const gridView: View<GridState, number> = {
  draw(s, c) {
    const cell = Math.min(48, (c.w - 8) / s.side);
    const left = (c.w - cell * s.side) / 2;
    const at = (i: number) => ({ x: left + (i % s.side) * cell + cell / 2, y: 4 + Math.floor(i / s.side) * cell + cell / 2 });
    const near = c.live && !c.reveal ? gridNeighbours(s, s.at) : [];
    const trail = new Set([...c.past.map((p) => p.at), ...(c.past.length ? [s.at] : [])]);
    const sprites = s.walls.map((wall, i): Sprite => {
      if (wall) return { id: `t${i}`, look: 'building', ...at(i), w: cell, h: cell, value: i * 5 + (i % 7) };
      const d = c.overlay?.dist[i];
      return {
        id: `t${i}`, look: 'street', ...at(i), w: cell, h: cell,
        text: d === undefined || i === s.goal ? undefined : String(d),
        tone: trail.has(i) ? 'trail' : c.overlay?.frontier.includes(i) ? 'sel' : d !== undefined ? 'wave' : 'plain',
        tap: near.includes(i) ? c.t('a11y.cell', { x: (i % s.side) + 1, y: Math.floor(i / s.side) + 1 }) : undefined,
      };
    });
    sprites.push({ id: 'goal', look: 'pin', ...at(s.goal), w: cell * 0.6, h: cell * 0.66 });
    sprites.push({ id: 'me', look: 'courier', ...at(s.at), w: cell * 0.72, h: cell * 0.8 });
    return { h: cell * s.side + 8, sprites };
  },
  tap: (_s, _sel, id) => ({ sel: null, move: Number(id.slice(1)) }),
  arrow(s, dir) {
    const [dx, dy] = STEP[dir];
    return gridNeighbours(s, s.at).find((j) => (j % s.side) - (s.at % s.side) === dx && Math.floor(j / s.side) - Math.floor(s.at / s.side) === dy);
  },
  targets: (_s, m) => [`t${m}`],
  describe: (s, m) => ({ key: 'move.walk', params: { x: (m % s.side) + 1, y: Math.floor(m / s.side) + 1 } }),
  goal: () => ({ key: 'goal.city-bfs' }),
};

/** Places junctions of a lattice graph, trimmed to the rows and columns in use. */
function place(s: Lattice, w: number) {
  const cols = s.cells.map((i) => i % s.cols);
  const rows = s.cells.map((i) => Math.floor(i / s.cols));
  const [c0, r0] = [Math.min(...cols), Math.min(...rows)];
  const [cs, rs] = [Math.max(...cols) - c0, Math.max(...rows) - r0];
  const dx = Math.min(130, (w - 72) / Math.max(1, cs));
  const dy = Math.min(96, dx);
  const left = (w - dx * cs) / 2;
  return { h: dy * rs + 76, at: (i: number) => ({ x: left + (cols[i] - c0) * dx, y: 38 + (rows[i] - r0) * dy }) };
}

function towards(s: Lattice, at: number, options: number[], dir: Dir): number | undefined {
  const [dx, dy] = STEP[dir];
  return options.find((j) => s.cells[j] - s.cells[at] === dx + dy * s.cols);
}

const letter = (i: number) => String.fromCharCode(65 + i);

export const streetsView: View<StreetsState, number> = {
  draw(s, c) {
    const { h, at } = place(s, c.w);
    const near = c.live && !c.reveal ? streetMoves(s) : [];
    const sprites = s.edges.map(([a, b], e): Sprite => {
      const [p, q] = [at(a), at(b)];
      return { id: `e${e}`, look: 'road', x: p.x, y: p.y, x2: q.x, y2: q.y, w: 13, h: 0, tone: s.seen.includes(e) ? 'trail' : 'plain' };
    });
    s.cells.forEach((_, i) => sprites.push({
      id: `n${i}`, look: 'junction', ...at(i), w: 42, h: 42, text: i === s.at ? undefined : letter(i),
      tap: near.includes(i) ? c.t('a11y.junction', { name: letter(i) }) : undefined,
    }));
    sprites.push({ id: 'me', look: 'courier', ...at(s.at), w: 30, h: 34 });
    return { h, sprites };
  },
  tap: (_s, _sel, id) => ({ sel: null, move: Number(id.slice(1)) }),
  arrow: (s, dir) => towards(s, s.at, streetMoves(s), dir),
  targets: (_s, m) => [`n${m}`],
  describe(s, m) {
    const edge = s.edges.findIndex((e) => e.includes(s.at) && e.includes(m));
    return { key: s.seen.includes(edge) ? 'move.back' : 'move.street', params: { name: letter(m) } };
  },
  goal: (s) => ({ key: 'goal.city-dfs', params: { n: s.edges.length } }),
};

export const roadsView: View<RoadsState, number> = {
  draw(s, c) {
    const { h, at } = place(s, c.w);
    const near = c.live && !c.reveal ? roadNeighbours(s, s.at).map((r) => r.to) : [];
    const route = [...c.past.map((p) => p.at), s.at];
    const used = (a: number, b: number) => route.some((v, k) => k > 0 && ((route[k - 1] === a && v === b) || (route[k - 1] === b && v === a)));
    const sprites = s.edges.map(([a, b, w], e): Sprite => {
      const [p, q] = [at(a), at(b)];
      return { id: `e${e}`, look: 'road', x: p.x, y: p.y, x2: q.x, y2: q.y, w: 9, h: 0, text: String(w), tone: used(a, b) ? 'trail' : 'plain' };
    });
    s.cells.forEach((_, i) => {
      const d = c.overlay?.dist[i];
      sprites.push({
        id: `n${i}`, look: 'junction', ...at(i), w: 40, h: 40,
        text: c.overlay ? (d === undefined ? '∞' : String(d)) : i === s.goal || i === s.at ? undefined : letter(i),
        tone: d === undefined ? 'plain' : c.overlay!.frontier.includes(i) ? 'sel' : 'wave',
        tap: near.includes(i) ? c.t('a11y.junction', { name: letter(i) }) : undefined,
      });
    });
    const goal = at(s.goal);
    const me = at(s.at);
    // During the search, keep the distances readable: move the figures aside.
    const aside = c.overlay ? 22 : 0;
    sprites.push({ id: 'goal', look: 'pin', x: goal.x + aside, y: goal.y - aside, w: 24, h: 28 });
    sprites.push({ id: 'me', look: 'courier', x: me.x + aside, y: me.y - aside * 0.8, w: 28, h: 32 });
    return { h, sprites };
  },
  tap: (_s, _sel, id) => ({ sel: null, move: Number(id.slice(1)) }),
  arrow: (s, dir) => towards(s, s.at, roadNeighbours(s, s.at).map((r) => r.to), dir),
  targets: (_s, m) => [`n${m}`],
  describe: (s, m) => ({ key: 'move.drive', params: { name: letter(m), w: roadNeighbours(s, s.at).find((r) => r.to === m)!.w } }),
  goal: () => ({ key: 'goal.city-dijkstra' }),
};

export const tripView: View<TripState, number> = {
  draw(s, c) {
    const width = Math.min(c.w, 620);
    const sx = (width - 64) / FIELD.w;
    const sy = Math.min(sx, 24);
    const left = (c.w - width) / 2 + 32;
    const at = (i: number) => ({ x: left + s.points[i][0] * sx, y: 34 + s.points[i][1] * sy });
    const todoList = tripLeft(s);
    const route = [...c.past.map((p) => p.at), s.at];
    const sprites: Sprite[] = [];
    for (let k = 1; k < route.length; k++) {
      const [p, q] = [at(route[k - 1]), at(route[k])];
      sprites.push({ id: `l${k}`, look: 'trace', x: p.x, y: p.y, x2: q.x, y2: q.y, w: 3, h: 0 });
    }
    s.points.forEach((_, i) => {
      const todo = todoList.includes(i);
      sprites.push({
        id: `p${i}`, look: i === 0 ? 'depot' : 'house', ...at(i), w: 40, h: 40, text: i === 0 ? undefined : letter(i - 1),
        tone: i > 0 && !todo ? 'good' : 'plain',
        tap: c.live && todo ? c.t('a11y.address', { name: letter(i - 1), d: gap(s, s.at, i) }) : undefined,
      });
      if (todo) sprites.push({ id: `d${i}`, look: 'mark', x: at(i).x, y: at(i).y + 30, w: 34, h: 20, text: String(gap(s, s.at, i)) });
    });
    const me = at(s.at);
    sprites.push({ id: 'me', look: 'courier', x: me.x + 18, y: me.y - 12, w: 26, h: 30 });
    return { h: 34 + FIELD.h * sy + 48, sprites };
  },
  tap: (_s, _sel, id) => ({ sel: null, move: Number(id.slice(1)) }),
  targets: (_s, m) => [`p${m}`],
  describe: (s, m) => ({ key: 'move.drive', params: { name: letter(m - 1), w: gap(s, s.at, m) } }),
  goal: (s) => ({ key: 'goal.city-delivery', params: { n: s.points.length - 1 } }),
};
