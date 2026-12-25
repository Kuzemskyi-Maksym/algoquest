import type { Overlay, Text } from '../core/level';
import type { Dir, Picture } from '../engine/sprite';

export type Translate = (key: string, params?: Text['params']) => string;

/** Everything a renderer may use besides the state itself. */
export interface Scene<S, M> {
  w: number;
  t: Translate;
  /** Sprite picked up by the player, if any. */
  sel: string | null;
  /** Earlier states of this attempt, oldest first (for trails). */
  past: readonly S[];
  /** The move that led here. */
  last?: M;
  overlay?: Overlay;
  /** Show hidden numbers: the level is over or this is a replay. */
  reveal: boolean;
  /** Can be tapped. */
  live: boolean;
}

export interface Tap<M> {
  sel: string | null;
  move?: M;
}

export interface View<S, M> {
  draw(s: S, c: Scene<S, M>): Picture;
  /** What a tap on a sprite means. */
  tap(s: S, sel: string | null, id: string): Tap<M>;
  /** Walk with the arrow keys instead of moving the focus. */
  arrow?(s: S, dir: Dir): M | undefined;
  /** Sprites to circle when hinting at a move. */
  targets(s: S, m: M): string[];
  /** One sentence about a move: replay captions and screen readers. */
  describe(s: S, m: M): Text;
  /** The task, with this puzzle's numbers. */
  goal(s: S): Text;
  /** True when the move was a mistake worth a shake. */
  slip?(s: S, m: M): boolean;
}
