import { useEffect, useMemo, useState } from 'preact/hooks';
import { clampSize } from '../core/level';
import { better, dayKey, previousDay, type SaveData } from '../core/progress';
import type { PlayRoute } from '../core/route';
import type { Stars } from '../core/scoring';
import { Session } from '../core/session';
import type { Dir } from '../engine/sprite';
import { findLevel, inWorld, LEVELS, type Level } from '../levels';
import { useApp } from './app-context';
import { dailyTasks, run } from './modes';
import { Results } from './results';
import { StageCanvas } from './stage-canvas';

/** Everything that changes in the save file when a puzzle is finished. */
function finish(old: SaveData, level: Level, route: PlayRoute, seed: number, stars: Stars, cost: number): SaveData {
  const next: SaveData = { ...old, badges: [...old.badges] };
  if (route.mode === 'campaign') next.best = { ...old.best, [level.id]: better(old.best[level.id], { stars, cost }) };
  if (route.mode === 'endless') next.endless = Math.max(old.endless, run.count);
  if (route.mode === 'daily') {
    const today = dayKey(new Date());
    const tasks = dailyTasks(today);
    // An old daily link still plays, it just doesn't count for today.
    if (tasks.some((d) => d.level.id === level.id && d.seed === seed)) {
      const had = old.daily.date === today ? old.daily.stars : {};
      const now = { ...had, [level.id]: Math.max(stars, had[level.id] ?? 0) as Stars };
      const complete = tasks.every((d) => now[d.level.id]);
      const first = complete && old.daily.lastDone !== today;
      next.daily = {
        date: today,
        stars: now,
        streak: first ? (old.daily.lastDone === previousDay(today) ? old.daily.streak + 1 : 1) : old.daily.streak,
        lastDone: complete ? today : old.daily.lastDone,
      };
    }
  }
  return next;
}

export function earned(save: SaveData): string[] {
  const three = (ids: string[]) => ids.every((id) => save.best[id]?.stars === 3);
  const out: string[] = [];
  if (Object.keys(save.best).length) out.push('first');
  if (three(inWorld('library').slice(1).map((l) => l.id))) out.push('halver');
  if (three(['city-delivery'])) out.push('greedy');
  if (save.daily.lastDone) out.push('daily');
  if (three(LEVELS.map((l) => l.id))) out.push('all');
  return out;
}

export function Play({ route }: { route: PlayRoute }) {
  const [attempt, setAttempt] = useState(0);
  const level = findLevel(route.level)!;
  const seed = route.seed ?? level.seed;
  const n = clampSize(level.sizes, route.n);
  return <Board key={`${level.id} ${seed} ${n} ${attempt}`} {...{ level, seed, n, route }} onAgain={() => setAttempt(attempt + 1)} />;
}

function Board({ level, seed, n, route, onAgain }: { level: Level; seed: number; n: number; route: PlayRoute; onAgain: () => void }) {
  const { t, sound, say, update, award } = useApp();
  const session = useMemo(() => new Session(level.rules, level.rules.generate(seed, n)), []);
  const [past, setPast] = useState<unknown[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [hints, setHints] = useState<string[]>([]);
  const [shake, setShake] = useState({ id: '', n: 0 });
  const [caption, setCaption] = useState('');
  const [showResults, setShowResults] = useState(false);
  const { rules, view } = level;
  const { state, cost, solved } = session;
  const target = rules.target(session.start);
  const par = rules.par(session.start);

  const make = (move: unknown, id: string) => {
    const before = session.state;
    const slip = view.slip?.(before, move) ?? false;
    const text = view.describe(before, move);
    if (!session.play(move)) {
      setShake((old) => ({ id, n: old.n + 1 }));
      sound('bad');
      return;
    }
    if (slip) setShake((old) => ({ id, n: old.n + 1 }));
    setPast((old) => [...old, before]);
    setHints([]);
    setCaption(t(text.key, text.params));
    say(`${t(text.key, text.params)}. ${t(`unit.${level.unit}`)}: ${session.cost}`);
    sound(slip ? 'bad' : session.solved ? 'win' : 'move');
    if (session.solved) {
      const stars = session.stars();
      if (route.mode === 'endless') run.count = stars === 3 ? run.count + 1 : 0;
      update((old) => finish(old, level, route, seed, stars, session.cost));
    }
  };

  useEffect(() => {
    if (!solved) return;
    award('');
    const timer = setTimeout(() => setShowResults(true), 900);
    return () => clearTimeout(timer);
  }, [solved]);

  const tap = (id: string) => {
    if (session.solved) return;
    const result = view.tap(session.state, sel, id);
    setSel(result.sel);
    if (result.move !== undefined) make(result.move, id);
    else sound('tap');
  };

  const arrow = (dir: Dir): boolean => {
    if (!view.arrow || session.solved) return false;
    const move = view.arrow(session.state, dir);
    if (move !== undefined) make(move, 'me');
    return true;
  };

  const hint = () => {
    const move = session.hint();
    if (move === undefined) return;
    const text = view.describe(session.state, move);
    setSel(null);
    setHints(view.targets(session.state, move));
    setCaption(t(text.key, text.params));
    say(t(text.key, text.params));
    sound('hint');
  };

  const goal = view.goal(state);
  const lost = cost > par ? 2 : cost > target ? 1 : 0;
  return (
    <div class={`play world-${level.world}`}>
      <header class="task">
        <p class="crumb">{t(`world.${level.world}`)}{route.mode === 'endless' && ` · ${t('ui.run', { n: run.count })}`}{route.mode === 'daily' && ` · ${t('ui.daily')}`}</p>
        <h1>{t(`name.${level.id}`)}</h1>
        <p class="story">{t(`story.${level.id}`)}</p>
        <p class="goal">{t(goal.key, goal.params)}</p>
      </header>
      <div class="hud">
        <p class="counter"><b data-testid="cost">{cost}</b> <span>{t(`unit.${level.unit}`)}</span></p>
        <p class="budget">
          <span class="left" aria-hidden="true">{'★'.repeat(3 - lost)}{'☆'.repeat(lost)}</span> <span class="nowrap">{t('ui.budget3', { a: target })}</span>{par > target && <> · <span class="nowrap">{t('ui.budget2', { b: par })}</span></>}
        </p>
        <div class="tools">
          <button type="button" class="btn" onClick={hint} disabled={solved} title={t('ui.hintCost')}>{t('ui.hint')} <small>−★</small></button>
          <button type="button" class="btn" onClick={onAgain}>{t('ui.restart')}</button>
        </div>
      </div>
      <StageCanvas level={level} state={state} past={past} sel={sel} reveal={solved} hints={hints} shake={shake} party={solved}
        label={t('ui.board')} onTap={tap} onArrow={arrow} />
      <p class="caption">{caption || '\u00a0'}{session.hinted && !solved && <small> {t('ui.hintUsed')}</small>}</p>
      {showResults && <Results {...{ level, route, seed, n, session, onAgain }} />}
    </div>
  );
}
