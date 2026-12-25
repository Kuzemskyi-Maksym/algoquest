import type { Sprite } from './sprite';

export interface Palette {
  ink: string;
  paper: string;
  soft: string;
  line: number;
}

export const palette = (contrast: boolean): Palette =>
  contrast
    ? { ink: '#000000', paper: '#ffffff', soft: '#3d3d3d', line: 3 }
    : { ink: '#1f2a52', paper: '#fffef9', soft: '#5a6488', line: 2 };

const YELLOW = '#ffd94f';
const GREEN = '#a9dfae';
const RED = '#ffb9ac';
const GREY = '#dfe2ea';
const WAVE = '#a8d2ff';
const TRAIL = '#ffe58f';
const SPINES = ['#6fae8c', '#e0a458', '#7d9bd6', '#cf7f76', '#a78bc4', '#5fa8a8'];

const font = (size: number) => `700 ${size}px "Balsamiq Sans", "Comic Sans MS", sans-serif`;

function toned(s: Sprite, plain: string): string {
  switch (s.tone) {
    case 'sel': return YELLOW;
    case 'good': return GREEN;
    case 'bad': return RED;
    case 'muted': return GREY;
    case 'wave': return WAVE;
    case 'trail': return TRAIL;
    default: return plain;
  }
}

function box(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill?: string) {
  c.beginPath();
  c.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  c.stroke();
}

function write(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, room = Infinity) {
  let fit = size;
  c.font = font(fit);
  const width = c.measureText(text).width;
  if (width > room) {
    fit = Math.max(8, (fit * room) / width);
    c.font = font(fit);
  }
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y + fit * 0.06);
}

/** Draws a sprite centred on the origin. */
export function paint(c: CanvasRenderingContext2D, s: Sprite, p: Palette): void {
  const { w, h } = s;
  const [l, t] = [-w / 2, -h / 2];
  c.strokeStyle = p.ink;
  c.lineWidth = p.line;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  switch (s.look) {
    case 'crate': {
      const sealed = s.tone === 'sealed';
      box(c, l, t, w, h, 5, toned(s, sealed ? '#c9a27a' : '#f2b266'));
      c.globalAlpha *= 0.35;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(l + 4, t + h * 0.22);
      c.lineTo(l + w - 4, t + h * 0.22);
      c.moveTo(l + 4, t + h * 0.78);
      c.lineTo(l + w - 4, t + h * 0.78);
      c.stroke();
      c.globalAlpha /= 0.35;
      if (s.text) write(c, s.text, 0, 0, Math.min(24, w * 0.55), p.ink, w - 6);
      break;
    }
    case 'belt':
      box(c, l, t, w, h, h / 2, '#cfd6e6');
      c.fillStyle = p.ink;
      for (let x = l + h / 2; x <= l + w - h / 2 + 1; x += Math.max(18, (w - h) / Math.round((w - h) / 26))) {
        c.beginPath();
        c.arc(x, 0, 2.5, 0, 7);
        c.fill();
      }
      break;
    case 'slot':
      c.setLineDash([5, 4]);
      box(c, l, t, w, h, 8, YELLOW);
      c.setLineDash([]);
      write(c, '▲', 0, 0, 18, p.ink);
      break;
    case 'tick':
      c.fillStyle = p.soft;
      c.beginPath();
      c.moveTo(0, t);
      c.lineTo(w / 2, h / 2);
      c.lineTo(-w / 2, h / 2);
      c.fill();
      break;
    case 'button':
      c.fillStyle = p.ink;
      c.beginPath();
      c.roundRect(l, t + 3, w, h, 10);
      c.fill();
      box(c, l, t, w, h, 10, toned(s, YELLOW));
      write(c, s.text ?? '', 0, 0, 16, p.ink, w - 14);
      break;
    case 'label':
      write(c, s.text ?? '', 0, 0, h, s.tone === 'muted' ? p.soft : p.ink, w);
      break;
    case 'mark':
      c.fillStyle = p.paper;
      box(c, l, t, w, h, h / 2, toned(s, p.paper));
      write(c, s.text ?? '', 0, 0, h * 0.72, p.ink, w - 4);
      break;
    case 'plank':
      box(c, l, t, w, h, 3, '#d9b88f');
      break;
    case 'book': {
      const open = s.tone === 'sel' || s.tone === 'good' || s.tone === 'bad';
      if (open) {
        box(c, l, t, w, h, 3, toned(s, p.paper));
        write(c, s.text ?? '', 0, s.sub ? -h * 0.13 : 0, 20, p.ink, w - 4);
        if (s.sub) write(c, s.sub, 0, h * 0.27, 17, p.ink);
      } else {
        box(c, l, t, w, h, 3, SPINES[(s.value ?? 0) % SPINES.length]);
        c.globalAlpha *= 0.55;
        c.fillStyle = p.paper;
        c.fillRect(l + 5, t + h * 0.16, w - 10, 4);
        c.fillRect(l + 5, t + h * 0.8, w - 10, 4);
        c.globalAlpha /= 0.55;
        if (s.text) write(c, s.text, 0, 0, 16, p.ink, w - 4);
      }
      break;
    }
    case 'drawer':
      box(c, l, t, w, h, 3, toned(s, '#f1dcb8'));
      write(c, s.text ?? '', 0, 0, Math.min(16, h * 0.5), p.ink, w - 4);
      break;
    case 'street':
      c.lineWidth = 1;
      c.strokeStyle = '#c3cadb';
      box(c, l, t, w, h, 3, toned(s, '#f4f6fb'));
      if (s.text) write(c, s.text, 0, 0, w * 0.4, p.ink);
      if (s.tap) {
        c.strokeStyle = p.ink;
        c.lineWidth = p.line;
        c.setLineDash([4, 4]);
        box(c, l + 3, t + 3, w - 6, h - 6, 4);
        c.setLineDash([]);
      }
      break;
    case 'building': {
      box(c, l + 1, t + 1, w - 2, h - 2, 2, ['#8fa3cf', '#9db4a4', '#c7a08f'][(s.value ?? 0) % 3]);
      c.fillStyle = p.paper;
      const q = w * 0.16;
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c.fillRect(dx * w * 0.2 - q / 2, dy * h * 0.18 - q / 2, q, q);
      break;
    }
    case 'junction':
      c.beginPath();
      c.arc(0, 0, w / 2, 0, 7);
      c.fillStyle = toned(s, p.paper);
      c.fill();
      if (s.tap) c.setLineDash([5, 4]);
      c.stroke();
      c.setLineDash([]);
      if (s.text) write(c, s.text, 0, 0, w * 0.42, p.ink, w - 6);
      break;
    case 'house':
    case 'depot': {
      const roof = h * 0.4;
      box(c, l + w * 0.1, t + roof, w * 0.8, h - roof, 2, toned(s, s.look === 'depot' ? '#c8d6f2' : '#ffe9c4'));
      c.beginPath();
      c.moveTo(l, t + roof);
      c.lineTo(0, t);
      c.lineTo(l + w, t + roof);
      c.closePath();
      c.fillStyle = s.look === 'depot' ? '#2f6fd0' : '#d9604f';
      c.fill();
      c.stroke();
      if (s.text) write(c, s.text, 0, t + roof + (h - roof) / 2, h * 0.36, p.ink, w * 0.7);
      break;
    }
    case 'pin':
      c.beginPath();
      c.moveTo(-w * 0.3, h / 2);
      c.lineTo(-w * 0.3, -h / 2);
      c.stroke();
      c.beginPath();
      c.moveTo(-w * 0.3, -h / 2);
      c.lineTo(w * 0.45, -h * 0.25);
      c.lineTo(-w * 0.3, 0);
      c.closePath();
      c.fillStyle = '#c8322b';
      c.fill();
      c.stroke();
      break;
    case 'courier': {
      // A small delivery robot: antenna, head with two eyes, parcel.
      c.beginPath();
      c.moveTo(0, t + h * 0.18);
      c.lineTo(0, t);
      c.stroke();
      box(c, l + w * 0.12, t + h * 0.18, w * 0.76, h * 0.42, 5, '#7fc4e8');
      c.fillStyle = p.ink;
      for (const dx of [-0.16, 0.16]) {
        c.beginPath();
        c.arc(dx * w, t + h * 0.38, w * 0.065, 0, 7);
        c.fill();
      }
      box(c, l + w * 0.22, t + h * 0.6, w * 0.56, h * 0.3, 2, '#f2b266');
      break;
    }
    case 'coin':
      c.beginPath();
      c.arc(0, 0, w / 2, 0, 7);
      c.fillStyle = toned(s, '#ffd36b');
      c.fill();
      c.stroke();
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(0, 0, Math.max(0, w / 2 - 5), 0, 7);
      c.stroke();
      write(c, s.text ?? '', 0, 0, w * 0.4, p.ink, w - 14);
      break;
    case 'card':
      box(c, l, t, w, h, 8, toned(s, p.paper));
      write(c, s.text ?? '', 0, -h * 0.17, 19, p.ink, w - 10);
      write(c, s.sub ?? '', 0, h * 0.24, 15, p.ink, w - 10);
      if (s.tone === 'good') write(c, '✓', w / 2 - 12, t + 13, 15, p.ink);
      break;
    case 'meter': {
      box(c, l, t, w, h, 6, p.paper);
      const fill = Math.max(0, Math.min(1, s.value ?? 0));
      if (fill > 0) box(c, l, t, w * fill, h, 6, '#c9b0e6');
      write(c, s.text ?? '', 0, 0, 15, p.ink, w - 10);
      break;
    }
    case 'job':
      box(c, l, t, w, h, 6, toned(s, '#d8c6ee'));
      write(c, (s.tone === 'good' ? '✓ ' : '') + (s.text ?? ''), 0, 0, 14, p.ink, w - 6);
      break;
    default:
      break;
  }
}

/** Roads and traces run between two points instead of having a box. */
export function paintLine(c: CanvasRenderingContext2D, s: Sprite, p: Palette): void {
  const [x2, y2] = [s.x2 ?? s.x, s.y2 ?? s.y];
  const stroke = (color: string, width: number, dash: number[] = []) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.beginPath();
    c.moveTo(s.x, s.y);
    c.lineTo(x2, y2);
    c.stroke();
    c.setLineDash([]);
  };
  c.lineCap = 'round';
  if (s.look === 'trace') {
    stroke(p.ink, 5);
    stroke('#ffd94f', 2.5);
    return;
  }
  stroke(p.ink, s.w + p.line * 2);
  stroke(s.tone === 'trail' ? '#ffd94f' : s.tone === 'wave' ? WAVE : '#ffffff', s.w);
  if (s.tone === 'plain' || !s.tone) stroke('#9aa6c4', 1.5, [6, 7]);
  if (s.text) {
    const [mx, my] = [(s.x + x2) / 2, (s.y + y2) / 2];
    c.strokeStyle = p.ink;
    c.lineWidth = p.line;
    c.beginPath();
    c.arc(mx, my, 13, 0, 7);
    c.fillStyle = p.paper;
    c.fill();
    c.stroke();
    write(c, s.text, mx, my, 16, p.ink);
  }
}
