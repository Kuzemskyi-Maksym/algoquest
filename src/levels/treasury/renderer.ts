import type { Sprite } from '../../engine/sprite';
import type { View } from '../view';
import { clash, DAY, packWeight, type CoinState, type JobsState, type PackMove, type PackState } from './model';
import { valueOf } from './solver';

export const coinView: View<CoinState, number> = {
  draw(s, c) {
    const sprites: Sprite[] = [
      { id: 'left', look: 'label', x: c.w / 2, y: 30, w: c.w - 20, h: 28, text: c.t('ui.leftToPay', { v: s.left }) },
      { id: 'tray', look: 'plank', x: c.w / 2, y: 136, w: c.w - 12, h: 9 },
    ];
    const step = Math.min(56, (c.w - 30) / Math.max(1, s.paid.length));
    const from = c.w / 2 - (step * (s.paid.length - 1)) / 2;
    const size = Math.max(20, Math.min(52, step - 4));
    s.paid.forEach((v, k) => sprites.push({ id: `p${k}`, look: 'coin', x: from + k * step, y: 130 - size / 2, w: size, h: size, text: String(v), tone: s.left ? 'plain' : 'good' }));
    const wide = Math.min(110, (c.w - 16) / s.coins.length);
    s.coins.forEach((v, k) => {
      const fits = v <= s.left;
      sprites.push({
        id: `c${v}`, look: 'coin', x: c.w / 2 + (k - (s.coins.length - 1) / 2) * wide, y: 206, w: Math.min(76, wide - 8), h: Math.min(76, wide - 8),
        text: String(v), alpha: fits ? 1 : 0.35, tap: c.live && fits ? c.t('a11y.coin', { v }) : undefined,
      });
    });
    return { h: 256, sprites };
  },
  tap: (_s, _sel, id) => ({ sel: null, move: Number(id.slice(1)) }),
  targets: (_s, m) => [`c${m}`],
  describe: (s, m) => ({ key: 'move.coin', params: { v: m, left: s.left - m } }),
  goal: (s) => ({ key: 'goal.gold-coins', params: { v: s.left + s.paid.reduce((a, b) => a + b, 0) } }),
};

const doneButton = (s: { closed: boolean }, live: boolean, text: string, x: number, y: number): Sprite => ({
  id: 'done', look: 'button', x, y, w: 180, h: 44, text, tap: live && !s.closed ? text : undefined, alpha: s.closed ? 0.5 : 1,
});

export const packView: View<PackState, PackMove> = {
  draw(s, c) {
    const n = s.items.length;
    const cols = Math.min(n, Math.max(2, Math.min(5, Math.floor((c.w - 8) / 106))));
    const step = Math.min(130, (c.w - 8) / cols);
    const rows = Math.ceil(n / cols);
    const used = packWeight(s);
    const sprites: Sprite[] = [
      { id: 'room', look: 'meter', x: c.w / 2, y: 26, w: c.w - 20, h: 32, value: used / s.capacity, text: c.t('ui.packed', { used, cap: s.capacity, value: valueOf(s, s.taken) }) },
    ];
    s.items.forEach(([w, v], i) => {
      const taken = s.taken.includes(i);
      const fits = taken || used + w <= s.capacity;
      const inRow = Math.floor(i / cols) === rows - 1 ? n - cols * (rows - 1) : cols;
      sprites.push({
        id: `i${i}`, look: 'card', x: c.w / 2 + ((i % cols) - (inRow - 1) / 2) * step, y: 96 + Math.floor(i / cols) * 84, w: step - 10, h: 72,
        text: c.t('ui.itemValue', { v }), sub: c.t('ui.itemWeight', { w }),
        tone: taken ? 'good' : fits ? 'plain' : 'muted', alpha: fits ? 1 : 0.6,
        tap: c.live && !s.closed && fits ? c.t(taken ? 'a11y.putBack' : 'a11y.item', { w, v }) : undefined,
      });
    });
    const y = 96 + rows * 84 - 16;
    sprites.push(doneButton(s, c.live, c.t('ui.closeBag'), c.w / 2, y));
    return { h: y + 34, sprites };
  },
  tap: (_s, _sel, id) => ({ sel: null, move: id === 'done' ? 'done' : Number(id.slice(1)) }),
  targets: (_s, m) => [m === 'done' ? 'done' : `i${m}`],
  describe(s, m) {
    if (m === 'done') return { key: 'move.close', params: { v: valueOf(s, s.taken) } };
    const [w, v] = s.items[m];
    return { key: s.taken.includes(m) ? 'move.unpack' : 'move.pack', params: { w, v } };
  },
  goal: (s) => ({ key: 'goal.gold-knapsack', params: { cap: s.capacity } }),
};

export const jobsView: View<JobsState, PackMove> = {
  draw(s, c) {
    const left = 14;
    const hour = (c.w - left * 2) / DAY;
    const sprites: Sprite[] = [];
    for (let h = 0; h <= DAY; h += 4) sprites.push({ id: `h${h}`, look: 'label', x: left + h * hour + (h === 0 ? 8 : h === DAY ? -8 : 0), y: 14, w: 60, h: 14, text: `${6 + h}:00`, tone: 'muted' });
    s.jobs.forEach(([a, b], i) => {
      const taken = s.taken.includes(i);
      const blocked = !taken && s.taken.some((k) => clash(s.jobs[i], s.jobs[k]));
      const params = { from: 6 + a, to: 6 + b };
      sprites.push({
        id: `j${i}`, look: 'job', x: left + ((a + b) / 2) * hour, y: 46 + i * 38, w: (b - a) * hour - 3, h: 32,
        text: `${6 + a}–${6 + b}`, tone: taken ? 'good' : blocked ? 'muted' : 'plain', alpha: blocked ? 0.55 : 1,
        tap: c.live && !s.closed && !blocked ? c.t(taken ? 'a11y.dropJob' : 'a11y.job', params) : undefined,
      });
    });
    const y = 46 + s.jobs.length * 38 + 16;
    sprites.push(doneButton(s, c.live, c.t('ui.lockPlan'), c.w / 2, y));
    return { h: y + 34, sprites };
  },
  tap: packView.tap as unknown as View<JobsState, PackMove>['tap'],
  targets: (_s, m) => [m === 'done' ? 'done' : `j${m}`],
  describe(s, m) {
    if (m === 'done') return { key: 'move.lock', params: { v: s.taken.length } };
    const [a, b] = s.jobs[m];
    return { key: s.taken.includes(m) ? 'move.drop' : 'move.job', params: { from: 6 + a, to: 6 + b } };
  },
  goal: (s) => ({ key: 'goal.gold-schedule', params: { n: s.jobs.length } }),
};
