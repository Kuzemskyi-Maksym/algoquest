export type WorldId = 'warehouse' | 'library' | 'city' | 'treasury';

export interface Text {
  key: string;
  params?: Record<string, string | number | undefined>;
}

/** A named algorithm that can be replayed next to the player. */
export interface Rival<M> {
  name: string;
  moves: M[];
}

/** Extra picture drawn over an algorithm's replay frame (BFS waves, settled nodes). */
export interface Overlay {
  /** Node or cell index -> number to print (distance found so far). */
  dist: Record<number, number>;
  /** Nodes discovered but not finished: the queue. */
  frontier: number[];
}

/**
 * The rules of one puzzle type. Nothing in here knows about drawing:
 * states are plain immutable data, so tests can brute-force them.
 */
export interface Rules<S, M> {
  generate(seed: number, n: number): S;
  legalMoves(s: S): M[];
  apply(s: S, m: M): S;
  /** What the move adds to the player's score (0 = free). */
  cost(s: S, m: M): number;
  isSolved(s: S): boolean;
  /** The reference algorithm, continuing from ANY reachable state. */
  solve(s: S): M[];
  /** Highest cost that still earns three stars. */
  target(start: S): number;
  /** Highest cost that still earns two stars. */
  par(start: S): number;
  /** Other algorithms worth comparing, for example a greedy that loses. */
  rivals?(start: S): Rival<M>[];
  /** Search progress to show while the reference algorithm replays. */
  overlays?(start: S): Overlay[];
}

export interface Sizes {
  min: number;
  max: number;
  campaign: number;
}

export interface LevelInfo {
  id: string;
  world: WorldId;
  sizes: Sizes;
  seed: number;
  /** Name of the reference algorithm (i18n key suffix). */
  algorithm: string;
  /** What is being counted (i18n key suffix). */
  unit: 'swaps' | 'comparisons' | 'opened' | 'guesses' | 'steps' | 'minutes' | 'coins' | 'left' | 'missed';
  /** Extra picture on the results screen. */
  insight?: 'growth' | 'tree';
}

export function clampSize(sizes: Sizes, n: number | undefined): number {
  if (n === undefined || !Number.isFinite(n)) return sizes.campaign;
  return Math.min(sizes.max, Math.max(sizes.min, Math.round(n)));
}
