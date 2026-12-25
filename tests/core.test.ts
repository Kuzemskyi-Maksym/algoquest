import { describe, expect, it } from 'vitest';
import { better, dayKey, load, previousDay, save } from '../src/core/progress';
import { hashSeed, Rng } from '../src/core/rng';
import { parseRoute, playHash } from '../src/core/route';
import { starsFor } from '../src/core/scoring';

describe('seeded RNG', () => {
  it('is deterministic and pinned, so shared links never change meaning', () => {
    const draw = (seed: number) => {
      const rng = new Rng(seed);
      return Array.from({ length: 6 }, () => rng.int(1, 100));
    };
    expect(draw(1234)).toEqual(draw(1234));
    expect(draw(1234)).not.toEqual(draw(1235));
    expect(draw(1234)).toMatchInlineSnapshot(`
      [
        8,
        71,
        91,
        98,
        5,
        12,
      ]
    `);
  });

  it('stays in range and covers it evenly', () => {
    const rng = new Rng(7);
    const count = [0, 0, 0, 0, 0];
    for (let i = 0; i < 20_000; i++) count[rng.int(0, 4)]++;
    for (const c of count) expect(Math.abs(c - 4000)).toBeLessThan(300);
  });

  it('shuffles without losing items', () => {
    expect(new Rng(3).shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(hashSeed('2027-01-09')).toBe(hashSeed('2027-01-09'));
    expect(hashSeed('2027-01-09')).not.toBe(hashSeed('2027-01-10'));
  });
});

describe('scoring', () => {
  it('gives stars by cost and takes one for a hint', () => {
    expect([4, 5, 7, 8].map((c) => starsFor(c, 4, 7, false))).toEqual([3, 2, 2, 1]);
    expect([4, 5, 8].map((c) => starsFor(c, 4, 7, true))).toEqual([2, 1, 1]);
  });
});

describe('routes', () => {
  const known = (id: string) => id === 'sort-swap';
  it('round-trips a level link', () => {
    expect(playHash('sort-swap', 1234, 8)).toBe('#play/sort-swap?seed=1234&n=8');
    expect(parseRoute('#play/sort-swap?seed=1234&n=8', known)).toEqual({ page: 'play', level: 'sort-swap', seed: 1234, n: 8, mode: 'link' });
    expect(parseRoute('#play/sort-swap', known)).toMatchObject({ mode: 'campaign' });
  });
  it('survives nonsense', () => {
    expect(parseRoute('#play/nope?seed=1', known)).toEqual({ page: 'home' });
    expect(parseRoute('#play/sort-swap?seed=-1&n=abc', known)).toMatchObject({ seed: undefined, n: undefined });
    expect(parseRoute('', known)).toEqual({ page: 'home' });
  });
});

describe('progress', () => {
  it('survives blocked or corrupt storage', () => {
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('full'); } };
    expect(load(broken).best).toEqual({});
    expect(() => save(load(broken), broken)).not.toThrow();
    expect(load({ getItem: () => '{oops' }).tutorial).toBe(false);
  });
  it('keeps the better result', () => {
    expect(better({ stars: 2, cost: 9 }, { stars: 3, cost: 7 }).stars).toBe(3);
    expect(better({ stars: 3, cost: 7 }, { stars: 2, cost: 5 }).stars).toBe(3);
    expect(better({ stars: 2, cost: 9 }, { stars: 2, cost: 8 }).cost).toBe(8);
  });
  it('steps back over month ends', () => {
    expect(previousDay('2027-01-01')).toBe('2026-12-31');
    expect(dayKey(new Date(2027, 0, 9))).toBe('2027-01-09');
  });
});
