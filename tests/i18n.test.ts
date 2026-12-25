import { describe, expect, it } from 'vitest';
import en from '../src/i18n/en.json';
import uk from '../src/i18n/uk.json';
import { translate } from '../src/i18n';
import { LEVELS } from '../src/levels';

const slots = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('texts', () => {
  it('both languages have the same keys and the same placeholders', () => {
    expect(Object.keys(uk).sort()).toEqual(Object.keys(en).sort());
    for (const [key, text] of Object.entries(en)) expect(slots((uk as Record<string, string>)[key]), key).toEqual(slots(text));
  });
  it('every level is fully described', () => {
    for (const l of LEVELS) {
      const keys = [`name.${l.id}`, `story.${l.id}`, `goal.${l.id}`, `why.${l.id}`, `unit.${l.unit}`, `algo.${l.algorithm}`, `world.${l.world}`];
      for (const r of l.rules.rivals?.(l.rules.generate(l.seed, l.sizes.campaign)) ?? []) keys.push(`algo.${r.name}`);
      for (const key of keys) expect(en).toHaveProperty([key]);
    }
  });
  it('fills in placeholders', () => {
    expect(translate('en', 'move.swap', { a: 3, b: 8 })).toBe('Swap 3 and 8');
  });
});
