import { useEffect, useMemo, useState } from 'preact/hooks';
import { clampSize } from '../core/level';
import { dayKey, defaults } from '../core/progress';
import { record } from '../core/replay';
import { playHash } from '../core/route';
import { findLevel, inWorld, LEVELS, WORLDS } from '../levels';
import { go, useApp } from './app-context';
import { CopyButton, StarRow } from './bits';
import { dailyTasks, nextEndless, randomSeed, run } from './modes';
import { StageCanvas } from './stage-canvas';

export const REPO = 'https://github.com/Kuzemskyi-Maksym/algoquest';

/** The menu picture is the real game playing itself. */
function Demo() {
  const { t, save } = useApp();
  const level = findLevel('sort-swap')!;
  const frames = useMemo(() => {
    const start = level.rules.generate(level.seed, 7);
    return record(level.rules, start, level.rules.solve(start));
  }, []);
  const [i, setI] = useState(0);
  const moving = save.settings.motion;
  useEffect(() => {
    if (!moving) return;
    const last = i === frames.length - 1;
    const timer = setTimeout(() => setI(last ? 0 : i + 1), last ? 2400 : 1000);
    return () => clearTimeout(timer);
  }, [i, moving]);
  const at = moving ? i : frames.length - 1;
  return <StageCanvas level={level} state={frames[at].state} last={frames[at].move} reveal label={t('algo.selection')} />;
}

export function Home() {
  const { t, save } = useApp();
  const started = Object.keys(save.best).length > 0;
  const next = LEVELS.find((l) => !save.best[l.id]);
  const play = !save.tutorial ? '#tutorial' : started && next ? playHash(next.id) : '#map';
  return (
    <div class="home">
      <div class="lead">
        <h1>AlgoQuest</h1>
        <p class="tagline">{t('ui.tagline')}</p>
        <p class="pitch">{t('ui.pitch')}</p>
        <a class="btn main huge" href={play}>{t(started ? 'ui.continue' : 'ui.play')}</a>
      </div>
      <Demo />
      <nav class="menu" aria-label={t('ui.menu')}>
        <a href="#map">{t('ui.map')}</a>
        <a href="#daily">{t('ui.daily')}</a>
        <a href="#endless">{t('ui.endless')}</a>
        <a href="#teachers">{t('ui.teachers')}</a>
        <a href="#settings">{t('ui.settings')}</a>
        <a href="#about">{t('ui.about')}</a>
      </nav>
    </div>
  );
}

const BADGES = ['first', 'watcher', 'halver', 'greedy', 'daily', 'all'];

export function WorldMap() {
  const { t, save } = useApp();
  const total = LEVELS.reduce((sum, l) => sum + (save.best[l.id]?.stars ?? 0), 0);
  return (
    <>
      <h1>{t('ui.map')}</h1>
      <p class="lede">{t('ui.total', { n: total, max: LEVELS.length * 3 })}</p>
      <div class="worlds">
        {WORLDS.map((world) => (
          <section key={world} class={`world world-${world}`} aria-labelledby={`w-${world}`}>
            <header>
              <h2 id={`w-${world}`}>{t(`world.${world}`)}</h2>
              <p>{t(`world.${world}.topic`)}</p>
            </header>
            <ol>
              {inWorld(world).map((l) => {
                const best = save.best[l.id];
                return (
                  <li key={l.id}>
                    <a href={playHash(l.id)}>
                      <span class="name">{t(`name.${l.id}`)}</span>
                      <span class="algo">{t(`algo.${l.algorithm}`)}{best && ` · ${t('ui.best', { v: best.cost })}`}</span>
                      <StarRow n={best?.stars ?? 0} />
                    </a>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
      <section class="badges">
        <h2>{t('ui.badges')}</h2>
        <ul>
          {BADGES.map((b) => (
            <li key={b} class={save.badges.includes(b) ? 'have' : ''}>
              <b>{save.badges.includes(b) ? '✓ ' : ''}{t(`badge.${b}`)}</b>
              <span>{t(`badge.${b}.how`)}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export function Daily() {
  const { t, save } = useApp();
  const today = dayKey(new Date());
  const tasks = dailyTasks(today);
  const stars = save.daily.date === today ? save.daily.stars : {};
  return (
    <div class="narrow">
      <h1>{t('ui.daily')}</h1>
      <p class="lede">{t('ui.dailyText')}</p>
      <ol class="tasks">
        {tasks.map(({ level, seed }) => (
          <li key={level.id} class={`world-${level.world}`}>
            <a href={playHash(level.id, seed, undefined, 'daily')}>
              <span class="name">{t(`name.${level.id}`)}</span>
              <span class="algo">{t(`world.${level.world}`)}</span>
              <StarRow n={stars[level.id] ?? 0} />
            </a>
          </li>
        ))}
      </ol>
      {tasks.every((d) => stars[d.level.id]) && <p class="lede">{t('ui.dailyDone')}</p>}
      <p class="note">{today} · {t('ui.streak', { n: save.daily.streak })}</p>
    </div>
  );
}

export function Endless() {
  const { t, save } = useApp();
  const begin = (type: string) => {
    run.type = type;
    run.count = 0;
    go(nextEndless());
  };
  return (
    <div class="narrow">
      <h1>{t('ui.endless')}</h1>
      <p class="lede">{t('ui.endlessText')}</p>
      <p class="note">{t('ui.bestRun', { n: save.endless })}</p>
      <button type="button" class="btn main huge" onClick={() => begin('mix')}>{t('ui.endlessMix')}</button>
      <h2>{t('ui.endlessPick')}</h2>
      <div class="row">
        {LEVELS.map((l) => <button key={l.id} type="button" class="btn" onClick={() => begin(l.id)}>{t(`name.${l.id}`)}</button>)}
      </div>
    </div>
  );
}

export function Teachers() {
  const { t } = useApp();
  const [id, setId] = useState('sort-swap');
  const [size, setSize] = useState<number>();
  const [seedText, setSeedText] = useState('1234');
  const level = findLevel(id)!;
  const n = clampSize(level.sizes, size);
  const seed = Number(seedText) || 0;
  const hash = playHash(id, seed, n);
  const link = `${location.origin}${location.pathname}${hash}`;
  const state = useMemo(() => level.rules.generate(seed, n), [level, seed, n]);
  return (
    <div class="teachers">
      <div>
        <h1>{t('ui.teachers')}</h1>
        <p class="lede">{t('ui.teachText')}</p>
        <label class="field">
          <span>{t('ui.puzzle')}</span>
          <select value={id} onChange={(e) => { setId(e.currentTarget.value); setSize(undefined); }}>
            {WORLDS.map((world) => (
              <optgroup key={world} label={t(`world.${world}`)}>
                {inWorld(world).map((l) => <option key={l.id} value={l.id}>{t(`name.${l.id}`)} ({t(`algo.${l.algorithm}`)})</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label class="field">
          <span>{t('ui.size')}: <b>{n}</b></span>
          <input type="range" min={level.sizes.min} max={level.sizes.max} value={n} onInput={(e) => setSize(Number(e.currentTarget.value))} />
        </label>
        <div class="field">
          <label for="seed">{t('ui.seed')}</label>
          <div class="row">
            <input id="seed" inputMode="numeric" maxLength={9} value={seedText} aria-describedby="seed-help"
              onInput={(e) => { const clean = e.currentTarget.value.replace(/\D/g, ''); e.currentTarget.value = clean; setSeedText(clean); }} />
            <button type="button" class="btn" onClick={() => setSeedText(String(randomSeed()))}>{t('ui.newSeed')}</button>
          </div>
          <small id="seed-help">{t('ui.seedHelp')}</small>
        </div>
        <label class="field">
          <span>{t('ui.link')}</span>
          <input readOnly value={link} data-testid="link" onFocus={(e) => e.currentTarget.select()} />
        </label>
        <div class="row">
          <CopyButton text={link} label={t('ui.copyLink')} main />
          <a class="btn" href={hash}>{t('ui.open')}</a>
        </div>
        <p class="note">{t('ui.teachTip')}</p>
      </div>
      <section class={`preview world-${level.world}`} aria-label={t('ui.preview')}>
        <h2>{t('ui.preview')}</h2>
        <StageCanvas level={level} state={state} label={t('ui.preview')} />
      </section>
    </div>
  );
}

export function SettingsPage() {
  const { t, save, update, say } = useApp();
  const [sure, setSure] = useState(false);
  const [done, setDone] = useState(false);
  const { settings } = save;
  const toggle = (key: 'sound' | 'motion' | 'contrast') => update((old) => ({ ...old, settings: { ...old.settings, [key]: !old.settings[key] } }));
  const erase = () => {
    if (!sure) return setSure(true);
    update((old) => ({ ...defaults(), settings: old.settings, tutorial: old.tutorial }));
    setSure(false);
    setDone(true);
    say(t('ui.resetDone'));
  };
  return (
    <div class="narrow">
      <h1>{t('ui.settings')}</h1>
      <fieldset class="pills">
        <legend>{t('ui.language')}</legend>
        {([['uk', 'Українська'], ['en', 'English']] as const).map(([lang, name]) => (
          <label key={lang}>
            <input type="radio" name="lang" checked={settings.lang === lang} onChange={() => update((old) => ({ ...old, settings: { ...old.settings, lang } }))} />
            <span lang={lang}>{name}</span>
          </label>
        ))}
      </fieldset>
      {(['sound', 'motion', 'contrast'] as const).map((key) => (
        <button key={key} type="button" class="switch" role="switch" aria-checked={settings[key]} onClick={() => toggle(key)}>
          <span>{t(`ui.${key}`)}</span><b>{t(settings[key] ? 'ui.on' : 'ui.off')}</b>
        </button>
      ))}
      <button type="button" class="btn danger" onClick={erase} onBlur={() => setSure(false)}>{t(sure ? 'ui.resetSure' : 'ui.reset')}</button>
      <p class="note">{t(done ? 'ui.resetDone' : 'ui.settingsNote')}</p>
    </div>
  );
}

export function About() {
  const { t } = useApp();
  return (
    <div class="narrow">
      <h1>{t('ui.about')}</h1>
      <p class="lede">{t('ui.aboutText')}</p>
      <p>{t('ui.offline')}</p>
      <h2>{t('ui.credits')}</h2>
      <p>{t('ui.creditsText')}</p>
      <p><a href={REPO}>{t('ui.source')}</a></p>
    </div>
  );
}
