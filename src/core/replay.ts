import type { Overlay, Rules } from './level';

export interface Frame<S, M> {
  state: S;
  /** Total cost after this frame. */
  cost: number;
  /** The move that led here; absent on the first frame. */
  move?: M;
  overlay?: Overlay;
}

/** Re-runs a list of moves from the start and keeps every state on the way. */
export function record<S, M>(rules: Rules<S, M>, start: S, moves: readonly M[]): Frame<S, M>[] {
  const frames: Frame<S, M>[] = [{ state: start, cost: 0 }];
  for (const move of moves) {
    const last = frames[frames.length - 1];
    frames.push({ state: rules.apply(last.state, move), cost: last.cost + rules.cost(last.state, move), move });
  }
  return frames;
}

/**
 * Frames of the reference algorithm. Path-finding first shows its search
 * (one overlay per frame, cost 0), then walks the path it found.
 */
export function recordReference<S, M>(rules: Rules<S, M>, start: S, moves: readonly M[]): Frame<S, M>[] {
  const walk = record(rules, start, moves);
  const overlays = rules.overlays?.(start) ?? [];
  if (!overlays.length) return walk;
  const last = overlays[overlays.length - 1];
  return [
    ...overlays.map((overlay) => ({ state: start, cost: 0, overlay })),
    ...walk.slice(1).map((f) => ({ ...f, overlay: last })),
  ];
}

export function totalCost<S, M>(rules: Rules<S, M>, start: S, moves: readonly M[]): number {
  return record(rules, start, moves).at(-1)!.cost;
}
