// Plays the game in a real browser with real clicks and taps.
//   node scripts/e2e.mjs [url]     (default: a local preview of dist/)
// Board coordinates come from the same renderers the game uses.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer, preview } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const { LEVELS } = await vite.ssrLoadModule('/src/levels/index.ts');
const local = process.argv[2] ? null : await preview({ preview: { port: 4319 }, logLevel: 'error' });
const base = process.argv[2] ?? 'http://localhost:4319/';
mkdirSync('.shots', { recursive: true });

const browser = await chromium.launch();
const problems = [];
const check = (ok, what) => { if (!ok) problems.push(what); };
const t = (key) => key;

const SIZES = {
  desktop: { viewport: { width: 1280, height: 900 } },
  phone: { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
};

async function open(size, hash, saved = {}) {
  const context = await browser.newContext({ ...SIZES[size], locale: 'en-US', reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
  await context.addInitScript((data) => { if (!localStorage['algoquest.v1']) localStorage['algoquest.v1'] = JSON.stringify(data); }, { tutorial: true, ...saved });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => problems.push(`${size} ${hash}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${size} ${hash}: console: ${m.text()}`); });
  await page.goto(base + hash);
  await page.locator('main h1').waitFor();
  return page;
}

async function press(page, size, level, state, sel, id, past) {
  const canvas = page.locator('.play canvas').first();
  const box = await canvas.boundingBox();
  const { sprites } = level.view.draw(state, { w: Math.floor(box.width), t, sel, past, reveal: false, live: true });
  const s = sprites.find((k) => k.id === id);
  const position = { x: s.x, y: s.y };
  if (size === 'phone') await canvas.tap({ position });
  else await canvas.click({ position });
}

async function solve(page, size, level, seed, n) {
  let state = level.rules.generate(seed, n);
  const past = [];
  for (const move of level.rules.solve(state)) {
    let sel = null;
    for (const id of level.view.targets(state, move)) {
      await press(page, size, level, state, sel, id, past);
      sel = level.view.tap(state, sel, id).sel;
    }
    past.push(state);
    state = level.rules.apply(state, move);
  }
  await page.locator('.results').waitFor({ timeout: 5000 });
  return level.rules.generate(seed, n);
}

/** Names the elements that stick out on the right, if the page can scroll sideways. */
const overflow = (page) => page.evaluate(() => {
  const { scrollWidth, clientWidth } = document.documentElement;
  if (scrollWidth <= clientWidth) return '';
  const wide = [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > clientWidth + 0.5);
  return wide.slice(-3).map((e) => `${e.tagName}.${e.getAttribute('class')}`).join(' ') || 'unknown element';
});
const fits = async (page, what) => {
  const wide = await overflow(page);
  check(!wide, `${what}: page scrolls sideways (${wide})`);
};

const jobs = [];
for (const size of Object.keys(SIZES)) {
  for (const level of LEVELS) {
    jobs.push([`${size} ${level.id}`, async () => {
      const page = await open(size, `#play/${level.id}`);
      const start = await solve(page, size, level, level.seed, level.sizes.campaign);
      const cost = Number(await page.getByTestId('cost').textContent());
      check(cost <= level.rules.target(start), `${size} ${level.id}: cost ${cost} over target`);
      check((await page.locator('.verdict .star.on').count()) === 3, `${size} ${level.id}: not three stars`);
      await page.getByRole('button', { name: 'Watch the algorithm' }).click();
      check((await page.locator('.replay canvas').count()) === 2, `${size} ${level.id}: replay needs two boards`);
      const end = await page.locator('.transport input').getAttribute('max');
      await page.locator('.transport input').fill(String(Math.floor(end / 2)));
      await fits(page, `${size} ${level.id}`);
      await page.screenshot({ path: `.shots/${size}-${level.id}.png`, fullPage: true });
      await page.reload();
      const saved = await page.evaluate(() => JSON.parse(localStorage['algoquest.v1']).best);
      check(saved[level.id]?.stars === 3, `${size} ${level.id}: progress not kept`);
      await page.context().close();
    }]);
  }
  for (const route of ['', '#map', '#daily', '#endless', '#teachers', '#settings', '#about', '#tutorial']) {
    jobs.push([`${size} page ${route}`, async () => {
      const page = await open(size, route);
      await fits(page, `${size} ${route || 'home'}`);
      await page.screenshot({ path: `.shots/${size}-page-${route.slice(1) || 'home'}.png`, fullPage: true });
      await page.getByRole('button', { name: 'Українська' }).click();
      await fits(page, `${size} ${route || 'home'} (uk)`);
      await page.screenshot({ path: `.shots/${size}-page-${route.slice(1) || 'home'}-uk.png`, fullPage: true });
      await page.context().close();
    }]);
  }
}

for (const level of LEVELS) {
  jobs.push([`largest ${level.id} on a phone`, async () => {
    const page = await open('phone', `#play/${level.id}?seed=77&n=${level.sizes.max}`);
    await fits(page, `phone ${level.id} max`);
    await solve(page, 'phone', level, 77, level.sizes.max);
    check((await page.locator('.verdict .star.on').count()) === 3, `phone ${level.id} max: not three stars`);
    await page.context().close();
  }]);
}

jobs.push(['first visit goes through the tutorial', async () => {
  const page = await open('phone', '', { tutorial: false });
  await page.getByRole('link', { name: 'Play', exact: true }).click();
  const level = LEVELS[0];
  let state = { crates: [7, 3, 5] };
  for (const [a, b] of [['c7', 'c3'], ['c7', 'c5']]) {
    await press(page, 'phone', level, state, null, a, []);
    await press(page, 'phone', level, state, a, b, []);
    state = level.rules.apply(state, level.view.tap(state, a, b).move);
  }
  await page.getByRole('button', { name: 'Choose a level' }).click();
  await page.getByRole('heading', { name: 'Levels' }).waitFor();
}]);

jobs.push(['hint costs a star', async () => {
  const page = await open('desktop', '#play/sort-adjacent');
  await page.getByRole('button', { name: /Hint/ }).click();
  await solve(page, 'desktop', LEVELS[0], LEVELS[0].seed, LEVELS[0].sizes.campaign);
  check((await page.locator('.verdict .star.on').count()) === 2, 'hint did not cost a star');
}]);

jobs.push(['keyboard only', async () => {
  const page = await open('desktop', '#play/city-bfs');
  const level = LEVELS.find((l) => l.id === 'city-bfs');
  let s = level.rules.generate(level.seed, level.sizes.campaign);
  await page.locator('.play canvas').focus();
  for (const to of level.rules.solve(s)) {
    const d = to - s.at;
    await page.keyboard.press(d === 1 ? 'ArrowRight' : d === -1 ? 'ArrowLeft' : d > 0 ? 'ArrowDown' : 'ArrowUp');
    s = level.rules.apply(s, to);
  }
  await page.locator('.results').waitFor();
  await page.goto(`${base}#play/find-guess?seed=5&n=10`);
  await page.getByRole('heading', { name: 'The secret number' }).waitFor();
  // Opening a page moves the focus to its start; wait for that first.
  await page.waitForFunction(() => document.activeElement?.id === 'main');
  await page.locator('.play canvas').focus();
  for (let k = 0; k < 10 && !(await page.locator('.results').count()); k++) {
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
  }
  await page.locator('.results').waitFor();
}]);

jobs.push(['teacher link opens the same puzzle', async () => {
  const page = await open('desktop', '#teachers');
  await page.getByLabel('Seed', { exact: true }).fill('1234');
  await page.getByLabel(/Size/).fill('8');
  const link = await page.getByTestId('link').inputValue();
  check(link.endsWith('#play/sort-swap?seed=1234&n=8'), `unexpected link ${link}`);
  await page.getByRole('button', { name: 'Copy link' }).click();
  check((await page.evaluate(() => navigator.clipboard.readText())) === link, 'copy link failed');
  await page.getByRole('link', { name: 'Open', exact: true }).click();
  await solve(page, 'desktop', LEVELS[1], 1234, 8);
  await page.getByRole('button', { name: 'Copy my result' }).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  check(/seed 1234, n = 8\).*★★★/.test(text), `unexpected result line ${text}`);
}]);

jobs.push(['daily and endless count', async () => {
  const page = await open('desktop', '#daily');
  for (let k = 0; k < 3; k++) {
    const href = await page.locator('.tasks a').nth(k).getAttribute('href');
    const [, id, seed] = href.match(/play\/([\w-]+)\?seed=(\d+)/);
    await page.goto(base + href);
    const level = LEVELS.find((l) => l.id === id);
    await solve(page, 'desktop', level, Number(seed), level.sizes.campaign);
    await page.goto(`${base}#daily`);
  }
  await page.getByText('Days in a row: 1').waitFor({ timeout: 3000 });
  await page.goto(`${base}#endless`);
  await page.getByRole('button', { name: 'The long arm' }).click();
  await page.waitForURL(/mode=endless/);
  const [, seed, n] = page.url().match(/seed=(\d+)&n=(\d+)/);
  await solve(page, 'desktop', LEVELS[1], Number(seed), Number(n));
  await page.locator('.verdict').getByText(/Run: 1/).waitFor({ timeout: 3000 });
}]);

jobs.push(['works offline after the first visit', async () => {
  const page = await open('desktop', '');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 10_000 });
  await page.context().setOffline(true);
  await page.reload();
  await page.getByRole('link', { name: 'Play', exact: true }).waitFor({ timeout: 5000 });
  check(await page.evaluate(() => document.fonts.load('700 16px "Balsamiq Sans"').then((f) => f.length > 0)), 'fonts missing offline');
}]);

const only = process.env.ONLY;
const queue = jobs.filter(([name]) => !only || name.includes(only));
const total = queue.length;
await Promise.all(Array.from({ length: 10 }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    try {
      await job[1]();
    } catch (e) {
      problems.push(`${job[0]}: ${e.message.split('\n').slice(0, 3).join(' ')}`);
    }
  }
}));
await browser.close();
await vite.close();
await local?.close();
console.log(problems.length ? `FAILED\n${[...new Set(problems)].join('\n')}` : `all ${total} browser checks passed`);
process.exit(problems.length ? 1 : 0);
