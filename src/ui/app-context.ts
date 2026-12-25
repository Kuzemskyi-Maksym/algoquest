import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { SaveData } from '../core/progress';
import type { Sound } from '../engine/audio';
import type { Translate } from '../levels/view';

export interface App {
  save: SaveData;
  update(change: (old: SaveData) => SaveData): void;
  award(badge: string): void;
  sound(name: Sound): void;
  say(text: string): void;
  t: Translate;
}

export const AppContext = createContext<App | null>(null);

export function useApp(): App {
  return useContext(AppContext)!;
}

export function go(hash: string): void {
  window.location.hash = hash;
}
