import type { Stars } from './scoring';

export interface Settings {
  lang: 'en' | 'uk';
  sound: boolean;
  motion: boolean;
  contrast: boolean;
}

export interface Best {
  stars: Stars;
  cost: number;
}

export interface SaveData {
  settings: Settings;
  best: Record<string, Best>;
  tutorial: boolean;
  badges: string[];
  daily: { date: string; stars: Record<string, Stars>; streak: number; lastDone: string };
  endless: number;
}

const KEY = 'algoquest.v1';

export function defaults(): SaveData {
  const nav = typeof navigator === 'undefined' ? undefined : navigator;
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    settings: { lang: nav?.language?.startsWith('uk') ? 'uk' : 'en', sound: true, motion: !reduce, contrast: false },
    best: {},
    tutorial: false,
    badges: [],
    daily: { date: '', stars: {}, streak: 0, lastDone: '' },
    endless: 0,
  };
}

/** Storage can be missing, full or blocked (private windows): the game must still run. */
export function load(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): SaveData {
  const base = defaults();
  try {
    const raw = JSON.parse(storage?.getItem(KEY) ?? '{}') as Partial<SaveData>;
    return {
      ...base,
      ...raw,
      settings: { ...base.settings, ...raw.settings },
      daily: { ...base.daily, ...raw.daily },
    };
  } catch {
    return base;
  }
}

export function save(data: SaveData, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  try {
    storage?.setItem(KEY, JSON.stringify(data));
  } catch {
    // Progress simply isn't kept.
  }
}

function safeStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** Keeps the better of two results: more stars first, then lower cost. */
export function better(old: Best | undefined, now: Best): Best {
  if (!old) return now;
  if (now.stars !== old.stars) return now.stars > old.stars ? now : old;
  return now.cost < old.cost ? now : old;
}

export function dayKey(date: Date): string {
  const two = (v: number) => String(v).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function previousDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1));
}
