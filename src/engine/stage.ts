import { paint, paintLine, palette } from './paint';
import type { Dir, Picture, Sprite } from './sprite';

interface Actor {
  from: Sprite;
  to: Sprite;
  start: number;
  leaving?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  color: string;
}

export interface StageOptions {
  onTap?: (id: string) => void;
  /** Return true if the level used the arrow key itself (walking). */
  onArrow?: (dir: Dir) => boolean;
  onFocus?: (label: string) => void;
}

const MOVE_MS = 260;
const SHAKE_MS = 320;
const NUMERIC = ['x', 'y', 'w', 'h', 'x2', 'y2', 'alpha', 'value'] as const;
const ease = (t: number) => 1 - (1 - t) ** 3;
const DIRS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

/**
 * Retained-mode scene on a 2D canvas. Give it a new picture and it works out
 * what moved. The animation loop only runs while something is changing.
 */
export class Stage {
  motion = true;
  contrast = false;
  private actors = new Map<string, Actor>();
  private particles: Particle[] = [];
  private shakes = new Map<string, number>();
  private hints = new Set<string>();
  private focused: string | null = null;
  private showFocus = false;
  private frame = 0;
  private width = 0;
  private height = 0;
  private abort = new AbortController();

  constructor(
    private canvas: HTMLCanvasElement,
    private options: StageOptions = {},
  ) {
    const signal = this.abort.signal;
    if (options.onTap) {
      canvas.addEventListener('pointerdown', (e) => {
        this.showFocus = false;
        const id = this.hit(e);
        if (id) {
          this.focused = id;
          options.onTap?.(id);
        }
        this.wake();
      }, { signal });
      canvas.addEventListener('pointermove', (e) => {
        canvas.style.cursor = this.hit(e) ? 'pointer' : 'default';
      }, { signal });
      canvas.addEventListener('keydown', (e) => this.key(e), { signal });
      canvas.addEventListener('focus', () => {
        if (canvas.matches(':focus-visible')) this.showFocus = true;
        this.wake();
      }, { signal });
      canvas.addEventListener('blur', () => {
        this.showFocus = false;
        this.wake();
      }, { signal });
    }
    void document.fonts?.load('700 16px "Balsamiq Sans"', 'Aя').then(() => this.wake(), () => undefined);
  }

  destroy(): void {
    this.abort.abort();
    cancelAnimationFrame(this.frame);
    this.frame = -1;
  }

  show(picture: Picture, width: number): void {
    const now = performance.now();
    const resized = width !== this.width || picture.h !== this.height;
    if (resized) {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      this.canvas.width = Math.round(width * ratio);
      this.canvas.height = Math.round(picture.h * ratio);
      this.canvas.style.height = `${picture.h}px`;
      this.width = width;
      this.height = picture.h;
    }
    const jump = resized || !this.motion;
    const next = new Map<string, Actor>();
    for (const s of picture.sprites) {
      const old = this.actors.get(s.id);
      const current = old && !old.leaving ? this.at(old, now) : undefined;
      const from = jump ? s : current ? { ...s, ...pickNumbers(current) } : { ...s, alpha: 0 };
      next.set(s.id, { from, to: s, start: jump ? -MOVE_MS : now });
    }
    if (!jump) {
      for (const [id, a] of this.actors) {
        if (next.has(id) || (a.leaving && now - a.start > MOVE_MS)) continue;
        next.set(id, a.leaving ? a : { from: this.at(a, now), to: { ...a.to, alpha: 0, tap: undefined }, start: now, leaving: true });
      }
    }
    this.actors = next;
    // A used-up sprite keeps the focus as a starting point for the arrow keys.
    if (this.focused && !next.has(this.focused)) this.focused = null;
    this.wake();
  }

  hint(ids: string[]): void {
    this.hints = new Set(ids);
    this.wake();
  }

  shake(id: string): void {
    this.shakes.set(id, performance.now());
    this.wake();
  }

  celebrate(): void {
    if (!this.motion) return;
    const now = performance.now();
    for (let i = 0; i < 70; i++) {
      this.particles.push({
        x: this.width * (0.2 + 0.6 * Math.random()),
        y: this.height * 0.45,
        vx: (Math.random() - 0.5) * 420,
        vy: -140 - Math.random() * 300,
        born: now,
        color: ['#ffd94f', '#c8322b', '#2f6fd0', '#3f8f6b', '#8a55b8'][i % 5],
      });
    }
    this.wake();
  }

  private at(a: Actor, now: number): Sprite {
    const t = Math.min(1, (now - a.start) / MOVE_MS);
    if (t >= 1) return a.to;
    const k = ease(t);
    const out: Sprite = { ...a.to };
    for (const key of NUMERIC) {
      const to = a.to[key] ?? (key === 'alpha' ? 1 : undefined);
      const from = a.from[key] ?? (key === 'alpha' ? 1 : to);
      if (to !== undefined && from !== undefined) out[key] = from + (to - from) * k;
    }
    if (a.to.hop && Math.abs(a.to.x - a.from.x) > 4) out.y -= Math.sin(t * Math.PI) * a.to.h * 0.5;
    return out;
  }

  private tappable(): Sprite[] {
    return [...this.actors.values()].filter((a) => a.to.tap && !a.leaving).map((a) => a.to);
  }

  /** Generous hit area: fingers are bigger than crates. */
  private hit(e: PointerEvent): string | null {
    const box = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) * this.width) / box.width;
    const y = ((e.clientY - box.top) * this.height) / box.height;
    let best: string | null = null;
    let near = Infinity;
    for (const s of this.tappable()) {
      const dx = Math.max(0, Math.abs(x - s.x) - s.w / 2);
      const dy = Math.max(0, Math.abs(y - s.y) - s.h / 2);
      const slack = Math.max(4, (44 - Math.min(s.w, s.h)) / 2);
      if (dx > slack || dy > slack) continue;
      const d = dx + dy + Math.hypot(x - s.x, y - s.y) / 1000;
      if (d < near) [near, best] = [d, s.id];
    }
    return best;
  }

  private key(e: KeyboardEvent): void {
    const dir = DIRS[e.key];
    if (dir) {
      e.preventDefault();
      this.showFocus = true;
      if (!this.options.onArrow?.(dir)) this.moveFocus(dir);
      this.wake();
    } else if ((e.key === 'Enter' || e.key === ' ') && this.focused && this.actors.get(this.focused)?.to.tap) {
      e.preventDefault();
      this.showFocus = true;
      this.options.onTap?.(this.focused);
    }
  }

  private moveFocus(dir: Dir): void {
    const all = this.tappable();
    const from = this.focused ? this.actors.get(this.focused)?.to : undefined;
    let pick: Sprite | undefined;
    if (!from) {
      pick = all.sort((a, b) => a.y - b.y || a.x - b.x)[0];
    } else {
      const flat = dir === 'left' || dir === 'right';
      const sign = dir === 'right' || dir === 'down' ? 1 : -1;
      let best = Infinity;
      for (const s of all) {
        const along = (flat ? s.x - from.x : s.y - from.y) * sign;
        const across = Math.abs(flat ? s.y - from.y : s.x - from.x);
        if (along <= 1) continue;
        const score = along + across * 2.5;
        if (score < best) [best, pick] = [score, s];
      }
    }
    if (pick) {
      this.focused = pick.id;
      this.options.onFocus?.(pick.tap!);
    }
  }

  private wake(): void {
    if (this.frame === 0) this.frame = requestAnimationFrame(() => this.draw());
  }

  private draw(): void {
    this.frame = 0;
    const now = performance.now();
    const c = this.canvas.getContext('2d');
    if (!c || !this.width) return;
    const ratio = this.canvas.width / this.width;
    const p = palette(this.contrast);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, this.width, this.height);
    let busy = false;

    for (const [id, a] of this.actors) {
      const done = now - a.start >= MOVE_MS;
      if (a.leaving && done) {
        this.actors.delete(id);
        continue;
      }
      if (!done) busy = true;
      const s = this.at(a, now);
      c.save();
      c.globalAlpha = s.alpha ?? 1;
      if (s.look === 'road' || s.look === 'trace') {
        paintLine(c, s, p);
      } else {
        let dx = 0;
        const shaken = this.shakes.get(id);
        if (shaken !== undefined) {
          const t = (now - shaken) / SHAKE_MS;
          if (t < 1 && this.motion) {
            dx = Math.sin(t * Math.PI * 6) * 6 * (1 - t);
            busy = true;
          } else {
            this.shakes.delete(id);
          }
        }
        c.translate(s.x + dx, s.y);
        paint(c, s, p);
        if (this.hints.has(id)) {
          const grow = this.motion ? 5 + Math.sin(now / 160) * 3 : 5;
          this.ring(c, s, grow, '#c8322b', [7, 5]);
          if (this.motion) busy = true;
        }
        if (this.showFocus && id === this.focused) this.ring(c, s, 4, p.ink, []);
      }
      c.restore();
    }

    this.particles = this.particles.filter((q) => now - q.born < 1400);
    for (const q of this.particles) {
      const t = (now - q.born) / 1000;
      c.globalAlpha = Math.max(0, 1 - t / 1.4);
      c.fillStyle = q.color;
      c.fillRect(q.x + q.vx * t, q.y + q.vy * t + 380 * t * t, 7, 7);
    }
    c.globalAlpha = 1;
    if (this.particles.length || busy) this.wake();
  }

  private ring(c: CanvasRenderingContext2D, s: Sprite, pad: number, color: string, dash: number[]): void {
    c.strokeStyle = color;
    c.lineWidth = 3.5;
    c.setLineDash(dash);
    c.beginPath();
    c.roundRect(-s.w / 2 - pad, -s.h / 2 - pad, s.w + pad * 2, s.h + pad * 2, 9);
    c.stroke();
    c.setLineDash([]);
  }
}

function pickNumbers(s: Sprite): Partial<Sprite> {
  const out: Partial<Sprite> = {};
  for (const key of NUMERIC) if (s[key] !== undefined) out[key] = s[key];
  return out;
}
