import { describe, expect, it } from 'vitest';
import { recordReference, totalCost } from '../src/core/replay';
import { Session } from '../src/core/session';
import type { WorldId } from '../src/core/level';
import { inWorld } from '../src/levels';
import type { Scene } from '../src/levels/view';
import { seeds } from './helpers';

const t = (key: string) => key;

/** Checks every level type must pass. Each world has its own test file, so they run in parallel. */
export function checkWorld(world: WorldId): void {
  describe.each(inWorld(world).map((l) => [l.id, l] as const))('%s', (_id, level) => {
    const { rules, view, sizes } = level;
    const sizeFor = (seed: number) => sizes.min + (seed % (sizes.max - sizes.min + 1));

    it('1000 seeds: deterministic, unsolved at the start, three stars reachable', () => {
      for (const seed of seeds(1000)) {
        const n = sizeFor(seed);
        const start = rules.generate(seed, n);
        expect(rules.generate(seed, n)).toEqual(start);
        expect(rules.isSolved(start)).toBe(false);
        const session = new Session(rules, start);
        for (const move of rules.solve(start)) expect(session.play(move)).toBe(true);
        expect(session.solved).toBe(true);
        expect(session.stars()).toBe(3);
        expect(rules.par(start)).toBeGreaterThanOrEqual(rules.target(start));
      }
    });

    it('rivals finish the puzzle with legal moves and never beat the reference', () => {
      for (const seed of seeds(60)) {
        const start = rules.generate(seed, sizeFor(seed));
        for (const rival of rules.rivals?.(start) ?? []) {
          const session = new Session(rules, start);
          for (const move of rival.moves) expect(session.play(move)).toBe(true);
          expect(session.solved).toBe(true);
          // Halving is about the worst case: on one lucky puzzle a plain scan may win.
          if (level.world === 'library' || level.id === 'sort-insert') continue;
          expect(session.cost).toBeGreaterThanOrEqual(totalCost(rules, start, rules.solve(start)));
        }
      }
    });

    it('following hints from a random position always finishes', () => {
      for (const seed of seeds(40)) {
        const session = new Session(rules, rules.generate(seed, sizeFor(seed)));
        for (let k = 0; k < 3 && !session.solved; k++) {
          const moves = rules.legalMoves(session.state).filter((m) => m !== 'done');
          if (moves.length) session.play(moves[(seed * 7 + k) % moves.length]);
        }
        for (let k = 0; k < 200 && !session.solved; k++) expect(session.play(session.hint()!)).toBe(true);
        expect(session.solved).toBe(true);
      }
    });

    it('every legal move can be made by tapping, on a phone and on a desktop', () => {
      for (const w of [328, 900]) {
        for (const n of [sizes.min, sizes.campaign, sizes.max]) {
          const start = rules.generate(level.seed, n);
          const scene: Scene<unknown, unknown> = { w, t, sel: null, past: [], reveal: false, live: true };
          const { sprites, h } = view.draw(start, scene);
          expect(new Set(sprites.map((s) => s.id)).size).toBe(sprites.length);
          for (const s of sprites.filter((k) => k.tap)) {
            expect(s.x - s.w / 2).toBeGreaterThanOrEqual(-1);
            expect(s.x + s.w / 2).toBeLessThanOrEqual(w + 1);
            expect(s.y + s.h / 2).toBeLessThanOrEqual(h + 1);
          }
          for (const move of rules.legalMoves(start)) {
            let sel: string | null = null;
            let made: unknown;
            for (const id of view.targets(start, move)) {
              expect(sprites.find((s) => s.id === id)?.tap, `${level.id} ${id}`).toBeTruthy();
              const tap = view.tap(start, sel, id);
              sel = tap.sel;
              made = tap.move;
            }
            expect(made).toEqual(move);
          }
        }
      }
    });

    it('every replay frame can be drawn and described', () => {
      const start = rules.generate(level.seed, sizes.campaign);
      const frames = recordReference(rules, start, rules.solve(start));
      frames.forEach((f, i) => {
        const past = frames.slice(0, i).map((p) => p.state);
        expect(view.draw(f.state, { w: 400, t, sel: null, past, last: f.move, overlay: f.overlay, reveal: true, live: false }).sprites.length).toBeGreaterThan(0);
        if (f.move !== undefined) expect(view.describe(frames[i - 1].state, f.move).key).toMatch(/^move\./);
      });
    });
  });
}
