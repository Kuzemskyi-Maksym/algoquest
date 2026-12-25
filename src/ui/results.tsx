import { useEffect, useRef, useState } from 'preact/hooks';
import { dayKey } from '../core/progress';
import { totalCost } from '../core/replay';
import { playHash, type PlayRoute } from '../core/route';
import type { Session } from '../core/session';
import { LEVELS, type Level } from '../levels';
import type { ShelfState } from '../levels/library/model';
import { go, useApp } from './app-context';
import { CopyButton, StarRow } from './bits';
import { CostBars, GrowthChart, SearchTree } from './charts';
import { dailyTasks, nextEndless, randomSeed, run } from './modes';
import { Replay } from './replay';

interface Props {
  level: Level;
  route: PlayRoute;
  seed: number;
  n: number;
  session: Session<unknown, unknown>;
  onAgain: () => void;
}

export function Results({ level, route, seed, n, session, onAgain }: Props) {
  const { t, award, save } = useApp();
  const [watching, setWatching] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);
  const stars = session.stars();
  const { rules } = level;
  const reference = totalCost(rules, session.start, rules.solve(session.start));
  const unit = t(`unit.${level.unit}`);
  const bars = [
    { name: t('ui.you'), value: session.cost, you: true },
    { name: t(`algo.${level.algorithm}`), value: reference },
    ...(rules.rivals?.(session.start) ?? []).map((r) => ({ name: t(`algo.${r.name}`), value: totalCost(rules, session.start, r.moves) })),
  ];

  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ behavior: save.settings.motion ? 'smooth' : 'auto', block: 'nearest' });
  }, []);

  const next = () => {
    if (route.mode === 'endless') return go(nextEndless());
    if (route.mode === 'daily') {
      const today = dayKey(new Date());
      const left = dailyTasks(today).find((d) => d.level.id !== level.id && !(save.daily.date === today && save.daily.stars[d.level.id]));
      return go(left ? playHash(left.level.id, left.seed, undefined, 'daily') : '#daily');
    }
    const following = LEVELS[LEVELS.indexOf(level) + 1];
    return go(following ? playHash(following.id) : '#map');
  };

  const headline = session.cost < reference ? 'ui.beat' : session.cost <= rules.target(session.start) ? 'ui.result3' : session.cost <= rules.par(session.start) ? 'ui.result2' : 'ui.result1';
  const text = t('ui.resultText', { name: t(`name.${level.id}`), seed, n, cost: session.cost, unit, stars: '★'.repeat(stars) + '☆'.repeat(3 - stars) });
  return (
    <section class="results" ref={panel}>
      <div class="verdict">
        <StarRow n={stars} big />
        <h2 ref={title} tabIndex={-1}>{t(headline)}</h2>
        {session.hinted && <p class="note">{t('ui.withHint')}</p>}
        {route.mode === 'endless' && <p class="note">{t('ui.run', { n: run.count })} · {t('ui.bestRun', { n: save.endless })}</p>}
      </div>
      <CostBars bars={bars} unit={unit} />
      <div class="row">
        <button type="button" class="btn main" onClick={next}>{t(route.mode === 'campaign' || route.mode === 'link' ? 'ui.next' : 'ui.nextPuzzle')}</button>
        <button type="button" class="btn" aria-expanded={watching} onClick={() => { setWatching(!watching); award('watcher'); }}>{t(watching ? 'ui.hide' : 'ui.watch')}</button>
        <button type="button" class="btn" onClick={onAgain}>{t('ui.again')}</button>
        {(route.mode === 'campaign' || route.mode === 'link') && (
          <button type="button" class="btn" onClick={() => go(playHash(level.id, randomSeed(), n))}>{t('ui.another')}</button>
        )}
        <CopyButton text={text} label={t('ui.copyResult')} />
      </div>
      {watching && <Replay level={level} start={session.start} moves={session.moves} />}
      <p class="why">{t(`why.${level.id}`)}</p>
      {level.insight === 'growth' && <GrowthChart n={n} cost={session.cost} />}
      {level.insight === 'tree' && <SearchTree state={session.state as ShelfState} />}
    </section>
  );
}
