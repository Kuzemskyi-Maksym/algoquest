import { useEffect, useMemo, useState } from 'preact/hooks';
import { record, recordReference, type Frame } from '../core/replay';
import type { Level } from '../levels';
import { useApp } from './app-context';
import { StepChart } from './charts';
import { StageCanvas } from './stage-canvas';

interface SideProps {
  level: Level;
  frames: Frame<unknown, unknown>[];
  i: number;
  title: string;
  unit: string;
}

function Side({ level, frames, i, title, unit }: SideProps) {
  const { t } = useApp();
  const k = Math.min(i, frames.length - 1);
  const frame = frames[k];
  const past = useMemo(() => frames.slice(0, k).filter((f) => f.move !== undefined || !f.overlay).map((f) => f.state), [frames, k]);
  let caption = t('ui.start');
  if (i >= frames.length) caption = t('ui.finished');
  else if (frame.move !== undefined) {
    const text = level.view.describe(frames[k - 1].state, frame.move);
    caption = t(text.key, text.params);
  } else if (frame.overlay) caption = t('ui.searching');
  return (
    <section class="side" aria-label={title}>
      <header><h4>{title}</h4><b class="count">{frame.cost} <small>{unit}</small></b></header>
      <StageCanvas level={level} state={frame.state} past={past} last={frame.move} overlay={frame.overlay} reveal label={title} />
      <p class="caption">{caption}</p>
    </section>
  );
}

/** Player's moves and an algorithm's moves, played in step on two boards. */
export function Replay({ level, start, moves }: { level: Level; start: unknown; moves: readonly unknown[] }) {
  const { t, save } = useApp();
  const rivals = useMemo(() => [
    { name: level.algorithm, reference: true, moves: level.rules.solve(start) },
    ...(level.rules.rivals?.(start) ?? []).map((r) => ({ ...r, reference: false })),
  ], [level, start]);
  const [pick, setPick] = useState(0);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [fast, setFast] = useState(false);
  const rival = rivals[pick];
  const mine = useMemo(() => record(level.rules, start, moves), [level, start, moves]);
  const theirs = useMemo(
    () => (rival.reference ? recordReference(level.rules, start, rival.moves) : record(level.rules, start, rival.moves)),
    [level, start, rival],
  );
  const end = Math.max(mine.length, theirs.length) - 1;
  const at = Math.min(i, end);

  useEffect(() => {
    if (!playing) return;
    if (at >= end) {
      setPlaying(false);
      return;
    }
    // Long replays speed up a little so nobody waits for a minute.
    const pace = (end > 30 ? 450 : 850) / (fast ? 2.5 : 1);
    const timer = setTimeout(() => setI(at + 1), at === 0 ? pace * 1.4 : pace);
    return () => clearTimeout(timer);
  }, [playing, at, end, fast]);

  const unit = t(`unit.${level.unit}`);
  const names: [string, string] = [t('ui.you'), t(`algo.${rival.name}`)];
  const jump = (to: number) => {
    setPlaying(false);
    setI(Math.max(0, Math.min(end, to)));
  };
  return (
    <section class="replay" aria-label={t('ui.replay')}>
      <h3>{t('ui.replay')}</h3>
      {rivals.length > 1 && (
        <fieldset class="pills">
          <legend>{t('ui.compareWith')}</legend>
          {rivals.map((r, k) => (
            <label key={r.name}>
              <input type="radio" name="rival" checked={k === pick} onChange={() => { setPick(k); setI(0); setPlaying(true); }} />
              <span>{t(`algo.${r.name}`)}</span>
            </label>
          ))}
        </fieldset>
      )}
      <div class={level.id === 'gold-schedule' ? 'sides stacked' : 'sides'}>
        <Side level={level} frames={mine} i={at} title={names[0]} unit={unit} />
        <Side level={level} frames={theirs} i={at} title={names[1]} unit={unit} />
      </div>
      <div class="transport">
        <button type="button" class="btn" onClick={() => jump(at - 1)} disabled={at === 0} aria-label={t('ui.back')}>◀</button>
        <button type="button" class="btn main" onClick={() => { if (at >= end) setI(0); setPlaying(!playing); }}>{playing ? t('ui.pause') : t('ui.resume')}</button>
        <button type="button" class="btn" onClick={() => jump(at + 1)} disabled={at === end} aria-label={t('ui.forward')}>▶</button>
        <input type="range" min={0} max={end} value={at} aria-label={t('ui.frame', { i: at, n: end })} onInput={(e) => jump(Number(e.currentTarget.value))} />
        <button type="button" class="btn" aria-pressed={fast} onClick={() => setFast(!fast)} aria-label={t('ui.speed')}>{fast ? '2.5×' : '1×'}</button>
      </div>
      {level.world !== 'treasury' && <StepChart a={mine.map((f) => f.cost)} b={theirs.map((f) => f.cost)} names={names} now={at} title={t('ui.stepChart', { unit })} />}
      {!save.settings.motion && <p class="sr">{t('ui.frame', { i: at, n: end })}</p>}
    </section>
  );
}
