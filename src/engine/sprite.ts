export type Look =
  | 'crate' | 'belt' | 'slot' | 'button' | 'label' | 'mark'
  | 'book' | 'plank' | 'drawer'
  | 'street' | 'building' | 'road' | 'junction' | 'house' | 'depot' | 'pin' | 'courier' | 'trace'
  | 'coin' | 'card' | 'meter' | 'job' | 'tick';

export type Tone = 'plain' | 'sel' | 'good' | 'bad' | 'muted' | 'sealed' | 'trail' | 'wave';

/**
 * One thing on the canvas, described by plain data. Renderers return a list of
 * these for a state; the stage animates between lists by matching ids.
 */
export interface Sprite {
  id: string;
  look: Look;
  /** Centre. For roads and traces: one end. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Other end of a road or trace. */
  x2?: number;
  y2?: number;
  text?: string;
  sub?: string;
  tone?: Tone;
  alpha?: number;
  /** 0..1 fill for meters; colour index for books. */
  value?: number;
  /** Lift off while moving, like a crate in a robot arm. */
  hop?: boolean;
  /** Spoken name. Its presence makes the sprite tappable. */
  tap?: string;
}

export interface Picture {
  h: number;
  sprites: Sprite[];
}

export type Dir = 'up' | 'down' | 'left' | 'right';
