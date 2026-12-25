import { hashSeed, Rng } from '../core/rng';
import { playHash } from '../core/route';
import { inWorld, LEVELS, type Level } from '../levels';

export interface DailyTask {
  level: Level;
  seed: number;
}

/** Three puzzles from the date: one from each of the main worlds. */
export function dailyTasks(date: string): DailyTask[] {
  const rng = new Rng(hashSeed(`daily ${date}`));
  return (['warehouse', 'library', 'city'] as const).map((world) => {
    const level = rng.pick(inWorld(world));
    return { level, seed: hashSeed(`${date} ${level.id}`) };
  });
}

/** The endless run lives in memory: closing the tab ends it. */
export const run = { type: 'mix', count: 0 };

export function nextEndless(): string {
  const level = run.type === 'mix' ? LEVELS[Math.floor(Math.random() * LEVELS.length)] : LEVELS.find((l) => l.id === run.type)!;
  const { campaign, max } = level.sizes;
  const n = Math.min(max, campaign + Math.floor((run.count / 10) * Math.max(1, max - campaign)));
  return playHash(level.id, randomSeed(), n, 'endless');
}

export const randomSeed = () => 1 + Math.floor(Math.random() * 99_999);
