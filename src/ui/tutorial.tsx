import { useEffect, useMemo, useState } from 'preact/hooks';
import { Session } from '../core/session';
import { findLevel } from '../levels';
import type { BeltState } from '../levels/warehouse/model';
import { go, useApp } from './app-context';
import { StarRow } from './bits';
import { StageCanvas } from './stage-canvas';

/** The first level in miniature, with one sentence of help per tap. */
export function Tutorial() {
  const { t, sound, say, update } = useApp();
  const level = findLevel('sort-adjacent')!;
  const session = useMemo(() => new Session<unknown, unknown>(level.rules, { crates: [7, 3, 5] } satisfies BeltState), []);
  const [sel, setSel] = useState<string | null>(null);
  const [shake, setShake] = useState({ id: '', n: 0 });
  const [, redraw] = useState(0);
  const move = session.solved ? undefined : session.rules.solve(session.state)[0];
  // One step at a time: only the crate the text talks about responds.
  const pair = move === undefined ? [] : level.view.targets(session.state, move);
  const targets = session.cost ? pair.filter((id) => id !== sel) : [pair[sel ? 1 : 0]].filter(Boolean);
  const text = session.solved
    ? t('tut.4', { n: session.cost })
    : session.cost ? t('tut.3') : t(sel ? 'tut.2' : 'tut.1');

  useEffect(() => say(text), [text]);

  const tap = (id: string) => {
    if (!targets.includes(id)) {
      sound('bad');
      return setShake({ id, n: shake.n + 1 });
    }
    const result = level.view.tap(session.state, sel, id);
    setSel(result.sel);
    if (result.move === undefined) return sound('tap');
    session.play(result.move);
    redraw(session.moves.length);
    sound(session.solved ? 'win' : 'move');
  };
  const leave = () => {
    update((old) => ({ ...old, tutorial: true }));
    go('#map');
  };
  return (
    <div class="play tutorial world-warehouse">
      <h1>{t('ui.tutorialTitle')}</h1>
      <p class="coach">{text}</p>
      <StageCanvas level={level} state={session.state} sel={sel} reveal={session.solved} hints={targets} shake={shake}
        party={session.solved} label={t('ui.board')} onTap={tap} />
      <div class="row">
        {session.solved && <StarRow n={session.stars()} big />}
        <button type="button" class={session.solved ? 'btn main' : 'btn'} onClick={leave}>{t(session.solved ? 'ui.tutorialGo' : 'ui.tutorialSkip')}</button>
      </div>
    </div>
  );
}
