import type { Sprite } from '../../engine/sprite';
import type { Scene, View } from '../view';
import type { BeltState, InsertMove, InsertState, MergeMove, MergeState, SwapMove } from './model';

const GAP = 6;

function row(n: number, w: number, max = 72) {
  const cw = Math.min(max, (w - 20 - GAP * (n - 1)) / n);
  const left = (w - (cw * n + GAP * (n - 1))) / 2;
  return { cw, x: (i: number) => left + i * (cw + GAP) + cw / 2, edge: (i: number) => left + i * (cw + GAP) - GAP / 2 };
}

const ranks = (all: readonly number[]) => {
  const sorted = [...all].sort((a, b) => a - b);
  return (v: number) => sorted.indexOf(v) / Math.max(1, sorted.length - 1);
};

/** Shared by the two swapping levels; they only differ in what a second tap may reach. */
function belt(goal: string, reach: (i: number, j: number) => boolean): View<BeltState, SwapMove> {
  return {
    draw(s, c) {
      const { cw, x } = row(s.crates.length, c.w);
      const rank = ranks(s.crates);
      const base = 168;
      const moved = !c.live && c.last ? [s.crates[c.last[0]], s.crates[c.last[1]]] : [];
      return {
        h: 206,
        sprites: [
          { id: 'belt', look: 'belt', x: c.w / 2, y: base + 11, w: c.w - 8, h: 18 },
          ...s.crates.map((v, i): Sprite => {
            const h = 46 + 72 * rank(v);
            const id = `c${v}`;
            const picked = c.sel === id;
            return {
              id, look: 'crate', x: x(i), y: base - h / 2 - (picked ? 16 : 0), w: cw, h,
              text: String(v), hop: true,
              tone: picked || moved.includes(v) ? 'sel' : c.reveal && c.live ? 'good' : 'plain',
              tap: c.live && !c.reveal ? c.t('a11y.crate', { v, i: i + 1 }) : undefined,
            };
          }),
        ],
      };
    },
    tap(s, sel, id) {
      if (!sel) return { sel: id };
      if (sel === id) return { sel: null };
      const [i, j] = [sel, id].map((k) => s.crates.indexOf(Number(k.slice(1)))).sort((a, b) => a - b);
      return reach(i, j) ? { sel: null, move: [i, j] } : { sel: id };
    },
    targets: (s, [i, j]) => [`c${s.crates[i]}`, `c${s.crates[j]}`],
    describe: (s, [i, j]) => ({ key: 'move.swap', params: { a: s.crates[i], b: s.crates[j] } }),
    goal: () => ({ key: goal }),
  };
}

export const adjacentView = belt('goal.sort-adjacent', (i, j) => j - i === 1);
export const swapView = belt('goal.sort-swap', () => true);

export const insertView: View<InsertState, InsertMove> = {
  draw(s, c) {
    const n = s.crates.length;
    const { cw, x, edge } = row(n, c.w);
    const over = s.done >= n;
    const base = 186;
    const rank = ranks(s.crates);
    const ready = !over && s.lo === s.hi;
    const sprites: Sprite[] = [{ id: 'belt', look: 'belt', x: c.w / 2, y: base + 11, w: c.w - 8, h: 18 }];
    s.crates.forEach((v, i) => {
      const held = i === s.done;
      const sorted = i < s.done;
      const h = over ? 46 + 72 * rank(v) : 52;
      const weighed = !over && s.weighed.includes(i);
      const inPlay = sorted && i >= s.lo && i < s.hi;
      sprites.push({
        id: `c${v}`, look: 'crate', x: x(i), y: held ? 62 : base - h / 2, w: cw, h, hop: !held,
        text: c.reveal || over ? String(v) : '?',
        tone: held ? 'sel' : over ? 'good' : c.reveal ? 'plain' : 'sealed',
        alpha: over || held || inPlay ? 1 : sorted ? 0.6 : 0.35,
        tap: !c.live || over ? undefined
          : sorted && !weighed ? c.t('a11y.weigh', { i: i + 1 })
          : held && ready ? c.t('a11y.slot') : undefined,
      });
      if (weighed) {
        sprites.push({ id: `m${v}`, look: 'mark', x: x(i), y: base - 72, w: 26, h: 26, text: i < s.lo ? '<' : '>', tone: i < s.lo ? 'wave' : 'bad' });
      }
    });
    if (!over && !ready) {
      for (let g = s.lo; g <= s.hi; g++) sprites.push({ id: `g${g}`, look: 'tick', x: edge(g), y: base + 32, w: 12, h: 10 });
    }
    if (ready) sprites.push({ id: 'slot', look: 'slot', x: Math.max(24, edge(s.lo)), y: base + 44, w: 44, h: 34, tap: c.live ? c.t('a11y.slot') : undefined });
    return { h: 256, sprites };
  },
  tap(s, _sel, id) {
    if (id === 'slot' || id === `c${s.crates[s.done]}`) return { sel: null, move: { put: s.lo } };
    return { sel: null, move: { weigh: s.crates.indexOf(Number(id.slice(1))) } };
  },
  targets: (s, m) => ('put' in m ? ['slot'] : [`c${s.crates[m.weigh]}`]),
  describe: (s, m) =>
    'put' in m
      ? { key: 'move.put', params: { i: m.put + 1 } }
      : { key: s.crates[s.done] > s.crates[m.weigh] ? 'move.lighter' : 'move.heavier', params: { i: m.weigh + 1 } },
  goal: () => ({ key: 'goal.sort-insert' }),
};

export const mergeView: View<MergeState, MergeMove> = {
  draw(s, c: Scene<MergeState, MergeMove>) {
    const n = s.a.length + s.b.length;
    const lane = row(Math.max(s.a.length, s.b.length) + 1, c.w, 60);
    const truck = row(n, c.w, 60);
    const sprites: Sprite[] = [];
    const rows = [{ name: 'a' as const, list: s.a, from: s.i, y: 78 }, { name: 'b' as const, list: s.b, from: s.j, y: 168 }];
    for (const { name, list, from, y } of rows) {
      sprites.push({ id: `belt-${name}`, look: 'belt', x: c.w / 2, y: y + 36, w: c.w - 8, h: 16 });
      sprites.push({ id: `name-${name}`, look: 'label', x: lane.x(0), y, w: lane.cw, h: 22, text: name.toUpperCase() });
      list.slice(from).forEach((v, k) => {
        const front = k === 0;
        sprites.push({
          id: `c${v}`, look: 'crate', x: lane.x(k + 1), y, w: lane.cw, h: 50, hop: true,
          text: front || c.reveal ? String(v) : '?',
          tone: front || c.reveal ? 'plain' : 'sealed',
          tap: c.live && front ? c.t('a11y.front', { v, belt: name.toUpperCase() }) : undefined,
        });
      });
    }
    const onlyA = s.j >= s.b.length && s.i < s.a.length;
    const onlyB = s.i >= s.a.length && s.j < s.b.length;
    if (onlyA || onlyB) {
      const text = c.t('ui.sendRest');
      sprites.push({ id: 'rest', look: 'button', x: c.w / 2 + 14, y: onlyA ? 168 : 78, w: Math.min(230, c.w - 90), h: 42, text, tap: c.live ? text : undefined });
    }
    sprites.push({ id: 'belt-out', look: 'belt', x: c.w / 2, y: 296, w: c.w - 8, h: 18 });
    s.out.forEach((v, k) => sprites.push({ id: `c${v}`, look: 'crate', x: truck.x(k), y: 260, w: truck.cw, h: 50, text: String(v), tone: 'good', hop: true }));
    return { h: 316, sprites };
  },
  tap: (s, _sel, id) => ({
    sel: null,
    move: id === 'rest' ? 'rest' : Number(id.slice(1)) === s.a[s.i] ? 'a' : 'b',
  }),
  targets: (s, m) => [m === 'rest' ? 'rest' : `c${m === 'a' ? s.a[s.i] : s.b[s.j]}`],
  describe(s, m) {
    if (m === 'rest') return { key: 'move.rest' };
    const v = m === 'a' ? s.a[s.i] : s.b[s.j];
    return { key: mergeView.slip!(s, m) ? 'move.jam' : 'move.take', params: { v, belt: m.toUpperCase() } };
  },
  goal: () => ({ key: 'goal.sort-merge' }),
  slip: (s, m) => m !== 'rest' && s.i < s.a.length && s.j < s.b.length && (m === 'a') === s.a[s.i] > s.b[s.j],
};
