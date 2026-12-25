import type { Sprite, Tone } from '../../engine/sprite';
import type { View } from '../view';
import { found, range, type FindKind, type ShelfState } from './model';

const GOALS: Record<FindKind, string> = {
  linear: 'goal.find-linear',
  exact: 'goal.find-binary',
  guess: 'goal.find-guess',
  first: 'goal.find-first',
};

/** Books already ruled out by what has been opened. */
function ruledOut(s: ShelfState, i: number): boolean {
  if (s.kind === 'linear') return false;
  const [lo, hi] = range(s);
  return i < lo || i > hi;
}

export const shelfView: View<ShelfState, number> = {
  draw(s, c) {
    const n = s.books.length;
    const over = found(s);
    const answer = over ? (s.kind === 'first' ? range(s)[0] : s.opened[s.opened.length - 1]) : -1;
    const last = s.opened[s.opened.length - 1];
    const sprites: Sprite[] = [];

    const tone = (i: number): Tone => {
      if (i === answer) return 'good';
      if (s.kind === 'linear' ? i === last : s.opened.includes(i)) return i === last && !c.live ? 'sel' : 'bad';
      return 'plain';
    };

    if (s.kind === 'guess') {
      const cell = Math.min(52, (c.w - 12) / 10);
      const ch = Math.min(cell, 38);
      const left = (c.w - cell * 10) / 2;
      s.books.forEach((v, i) => {
        const out = i !== answer && ruledOut(s, i);
        sprites.push({
          id: `b${i}`, look: 'drawer', x: left + (i % 10) * cell + cell / 2, y: 8 + Math.floor(i / 10) * ch + ch / 2, w: cell - 4, h: ch - 4,
          text: String(v), tone: out && !s.opened.includes(i) ? 'muted' : tone(i), alpha: out && !s.opened.includes(i) ? 0.45 : 1,
          tap: c.live && !over && !s.opened.includes(i) ? c.t('a11y.drawer', { v }) : undefined,
        });
      });
      return { h: 16 + Math.ceil(n / 10) * ch, sprites };
    }

    const fit = Math.max(5, Math.min(16, Math.floor((c.w - 12) / 44)));
    const rows = Math.ceil(n / fit);
    const per = Math.ceil(n / rows);
    const step = Math.min(58, (c.w - 12) / per);
    const left = (c.w - step * per) / 2;
    for (let r = 0; r < rows; r++) sprites.push({ id: `shelf${r}`, look: 'plank', x: c.w / 2, y: 82 + r * 104, w: c.w - 6, h: 9 });
    s.books.forEach((v, i) => {
      const r = Math.floor(i / per);
      const kind = tone(i);
      const x = left + (i % per) * step + step / 2;
      const isOpen = kind !== 'plain';
      const out = ruledOut(s, i) && i !== answer;
      const arrow = s.kind === 'linear' || i === answer || !isOpen ? undefined : v < s.want ? '→' : '←';
      sprites.push({
        id: `b${i}`, look: 'book', x, y: 43 + r * 104, w: Math.min(44, step - 5), h: 68, value: i * 7 + (i >> 1),
        text: isOpen || c.reveal ? String(v) : undefined, sub: arrow, tone: kind,
        alpha: out ? (isOpen ? 0.7 : 0.35) : 1,
        tap: c.live && !over && !(s.kind === 'linear' ? i === last : isOpen) ? c.t('a11y.book', { i: i + 1 }) : undefined,
      });
      sprites.push({ id: `i${i}`, look: 'label', x, y: 96 + r * 104, w: step, h: 13, text: String(i + 1), tone: 'muted' });
    });
    return { h: rows * 104 + 6, sprites };
  },
  tap: (_s, _sel, id) => ({ sel: null, move: Number(id.slice(1)) }),
  targets: (_s, m) => [`b${m}`],
  describe(s, i) {
    const v = s.books[i];
    const params = { i: i + 1, v };
    if (s.kind === 'guess') return { key: v === s.want ? 'move.guessed' : v < s.want ? 'move.higher' : 'move.lower', params };
    if (s.kind === 'first' && found({ ...s, opened: [...s.opened, i] })) {
      return { key: 'move.proven', params: { ...params, first: range({ ...s, opened: [...s.opened, i] })[0] + 1 } };
    }
    if (v === s.want) return { key: s.kind === 'first' ? 'move.copy' : 'move.found', params };
    if (s.kind === 'linear') return { key: 'move.notIt', params };
    return { key: v < s.want ? 'move.tooSmall' : 'move.tooBig', params };
  },
  // The number to guess stays secret.
  goal: (s) => ({ key: GOALS[s.kind], params: s.kind === 'guess' ? { n: s.books.length } : { want: s.want, n: s.books.length } }),
};
