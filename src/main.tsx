import '@fontsource/balsamiq-sans/latin-700.css';
import '@fontsource/balsamiq-sans/cyrillic-700.css';
import '@fontsource/onest/latin-400.css';
import '@fontsource/onest/cyrillic-400.css';
import '@fontsource/onest/latin-600.css';
import '@fontsource/onest/cyrillic-600.css';
import './style.css';
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { load, save as store, type SaveData } from './core/progress';
import { parseRoute, type Route } from './core/route';
import { play } from './engine/audio';
import { translate } from './i18n';
import { findLevel } from './levels';
import type { Translate } from './levels/view';
import { AppContext, type App } from './ui/app-context';
import { About, Daily, Endless, Home, REPO, SettingsPage, Teachers, WorldMap } from './ui/pages';
import { earned, Play } from './ui/play';
import { Tutorial } from './ui/tutorial';

const current = () => parseRoute(location.hash, (id) => Boolean(findLevel(id)));

function Page({ route }: { route: Route }) {
  switch (route.page) {
    case 'play': return <Play route={route} />;
    case 'map': return <WorldMap />;
    case 'daily': return <Daily />;
    case 'endless': return <Endless />;
    case 'teachers': return <Teachers />;
    case 'settings': return <SettingsPage />;
    case 'about': return <About />;
    case 'tutorial': return <Tutorial />;
    default: return <Home />;
  }
}

function Root() {
  const [data, setData] = useState<SaveData>(load);
  const [route, setRoute] = useState<Route>(current);
  const [spoken, setSpoken] = useState('');
  const [toast, setToast] = useState('');
  const fresh = useRef(data);
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  const { lang, sound, contrast, motion } = data.settings;
  const t: Translate = (key, params) => translate(lang, key, params);

  const update = (change: (old: SaveData) => SaveData) => {
    fresh.current = change(fresh.current);
    store(fresh.current);
    setData(fresh.current);
  };
  const award = (extra: string) => {
    const have = fresh.current.badges;
    const news = [...earned(fresh.current), ...(extra ? [extra] : [])].filter((b) => !have.includes(b));
    if (!news.length) return;
    update((old) => ({ ...old, badges: [...old.badges, ...news] }));
    setToast(t('ui.badgeNew', { name: news.map((b) => t(`badge.${b}`)).join(', ') }));
  };
  const app: App = { save: data, update, award, sound: (name) => play(name, fresh.current.settings.sound), say: setSpoken, t };

  useEffect(() => {
    const change = () => setRoute(current());
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.classList.toggle('contrast', contrast);
    document.documentElement.classList.toggle('still', !motion);
  }, [lang, contrast, motion]);

  useEffect(() => {
    const name = route.page === 'play' ? t(`name.${route.level}`) : route.page === 'home' ? t('ui.tagline') : t(route.page === 'tutorial' ? 'ui.tutorialTitle' : `ui.${route.page}`);
    document.title = `AlgoQuest · ${name}`;
  }, [route, lang]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [route]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <AppContext.Provider value={app}>
      <a class="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }}>{t('ui.skip')}</a>
      <header class="bar">
        {route.page === 'home' ? <span /> : <a class="logo" href="#">AlgoQuest</a>}
        <nav>
          {route.page !== 'home' && route.page !== 'map' && <a href="#map">{t('ui.map')}</a>}
          <button type="button" onClick={() => update((old) => ({ ...old, settings: { ...old.settings, lang: lang === 'uk' ? 'en' : 'uk' } }))} lang={lang === 'uk' ? 'en' : 'uk'}>
            {lang === 'uk' ? 'English' : 'Українська'}
          </button>
          <button type="button" class="icon" onClick={() => update((old) => ({ ...old, settings: { ...old.settings, sound: !sound } }))} aria-label={t(sound ? 'ui.mute' : 'ui.unmute')} title={t(sound ? 'ui.mute' : 'ui.unmute')}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
              {sound ? <path d="M15 9c1.6 1.7 1.6 4.3 0 6M17.5 6.5c3 3 3 8 0 11" /> : <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" />}
            </svg>
          </button>
        </nav>
      </header>
      <main id="main" ref={main} tabIndex={-1}><Page route={route} /></main>
      <footer><p>{t('ui.builtBy')}</p><p><a href={REPO}>GitHub</a> · <a href="#about">{t('ui.credits')}</a></p></footer>
      <p class="sr" aria-live="polite">{spoken}</p>
      <p class={toast ? 'toast on' : 'toast'} role="status">{toast}</p>
    </AppContext.Provider>
  );
}

render(<Root />, document.getElementById('app')!);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => undefined));
}
