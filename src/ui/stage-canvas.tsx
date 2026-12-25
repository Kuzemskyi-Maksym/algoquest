import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Overlay } from '../core/level';
import type { Dir } from '../engine/sprite';
import { Stage } from '../engine/stage';
import type { Level } from '../levels';
import { useApp } from './app-context';

export interface StageProps {
  level: Level;
  state: unknown;
  past?: readonly unknown[];
  last?: unknown;
  overlay?: Overlay;
  sel?: string | null;
  reveal?: boolean;
  hints?: string[];
  label: string;
  /** Present on the playable board only. */
  onTap?: (id: string) => void;
  onArrow?: (dir: Dir) => boolean;
  /** Sprite to shake, with a counter so that repeats work. */
  shake?: { id: string; n: number };
  party?: boolean;
}

const NONE: readonly unknown[] = [];

export function StageCanvas(props: StageProps) {
  const { save, t, say } = useApp();
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const talk = useRef(say);
  talk.current = say;
  const [width, setWidth] = useState(0);
  const live = Boolean(props.onTap);

  useLayoutEffect(() => {
    const measure = () => setWidth(Math.floor(canvas.current?.clientWidth ?? 0));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(holder.current!);
    return () => watch.disconnect();
  }, []);

  // Layout effect: the stage must exist before the first picture is drawn below.
  useLayoutEffect(() => {
    const s = new Stage(canvas.current!, live
      ? {
          onTap: (id) => latest.current.onTap?.(id),
          onArrow: (dir) => latest.current.onArrow?.(dir) ?? false,
          onFocus: (label) => talk.current(label),
        }
      : {});
    stage.current = s;
    return () => s.destroy();
  }, [live]);

  const { level, state, past = NONE, last, overlay, sel = null, reveal = false } = props;
  const { motion, contrast, lang } = save.settings;

  useLayoutEffect(() => {
    if (width < 40 || !stage.current) return;
    stage.current.motion = motion;
    stage.current.contrast = contrast;
    stage.current.show(level.view.draw(state, { w: width, t, sel, past, last, overlay, reveal, live }), width);
  }, [width, level, state, sel, overlay, reveal, live, motion, contrast, lang]);

  const hints = props.hints?.join('|') ?? '';
  useEffect(() => stage.current?.hint(hints ? hints.split('|') : []), [hints]);
  useEffect(() => {
    if (props.shake?.n) stage.current?.shake(props.shake.id);
  }, [props.shake?.n]);
  useEffect(() => {
    if (props.party) stage.current?.celebrate();
  }, [props.party]);

  return (
    <div class="stage" ref={holder}>
      <canvas ref={canvas} tabIndex={live ? 0 : undefined} role={live ? 'application' : 'img'} aria-label={props.label} />
    </div>
  );
}
