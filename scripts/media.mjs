// Records the README screenshots, the social preview and the gameplay GIF.
// Needs ffmpeg in PATH and a fresh `npm run build`.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer, preview } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const { findLevel } = await vite.ssrLoadModule('/src/levels/index.ts');
const local = await preview({ preview: { port: 4320 }, logLevel: 'error' });
const base = 'http://localhost:4320/';
mkdirSync('docs/media', { recursive: true });
const browser = await chromium.launch();
const t = (key) => key;

async function open(hash, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1100, height: 760 }, locale: 'en-US', ...options });
  await context.addInitScript(() => { localStorage['algoquest.v1'] ??= JSON.stringify({ tutorial: true, badges: ['first', 'watcher'] }); });
  const page = await context.newPage();
  await page.goto(base + hash);
  await page.waitForTimeout(700);
  return page;
}

/** Plays moves with the mouse, slowly enough to follow. */
async function perform(page, id, moves, pace) {
  const level = findLevel(id);
  let state = level.rules.generate(level.seed, level.sizes.campaign);
  const past = [];
  const canvas = page.locator('.play canvas').first();
  for (const move of moves(level, state)) {
    let sel = null;
    for (const target of level.view.targets(state, move)) {
      const w = await canvas.evaluate((e) => e.clientWidth);
      const { sprites } = level.view.draw(state, { w, t, sel, past, reveal: false, live: true });
      const s = sprites.find((k) => k.id === target);
      await canvas.click({ position: { x: s.x, y: s.y } });
      await page.waitForTimeout(pace);
      sel = level.view.tap(state, sel, target).sel;
    }
    past.push(state);
    state = level.rules.apply(state, move);
  }
}
const best = (level, state) => level.rules.solve(state);

async function replayShot(id, share, file, rival) {
  const page = await open(`#play/${id}`, { viewport: { width: 1100, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1.5 });
  await perform(page, id, rival ? (level, state) => level.rules.rivals(state)[0].moves : best, 10);
  await page.getByRole('button', { name: 'Watch the algorithm' }).click();
  const range = page.locator('.transport input');
  await range.fill(String(Math.round(Number(await range.getAttribute('max')) * share)));
  await page.waitForTimeout(4300); // let the badge message go away
  await page.locator('.replay').screenshot({ path: `docs/media/${file}` });
  await page.context().close();
}

async function gif() {
  const size = { width: 900, height: 640 };
  const page = await open('#play/sort-swap', { viewport: size, recordVideo: { dir: '.shots/video', size } });
  await page.evaluate(() => document.querySelector('.hud').scrollIntoView());
  // A believable beginner: one wasted swap, then the right ones.
  await perform(page, 'sort-swap', (level, state) => {
    const wasted = level.rules.legalMoves(state).find((m) => {
      const next = level.rules.apply(state, m);
      return level.rules.target(next) > level.rules.target(state);
    });
    return [wasted, ...best(level, level.rules.apply(state, wasted))];
  }, 330);
  await page.locator('.results').waitFor();
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: 'Watch the algorithm' }).click();
  await page.evaluate(() => document.querySelector('.replay').scrollIntoView({ behavior: 'smooth' }));
  await page.waitForTimeout(7500);
  const video = page.video();
  await page.context().close();
  const filter = 'fps=10,scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none';
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '0.8', '-i', await video.path(), '-vf', filter, 'docs/media/gameplay.gif']);
  rmSync('.shots/video', { recursive: true, force: true });
}

async function pages() {
  const home = await open('', { viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
  await home.screenshot({ path: 'public/og.png' });
  await home.context().close();
  const map = await open('#map', { viewport: { width: 1100, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1.5 });
  await map.screenshot({ path: 'docs/media/levels.png' });
  await map.context().close();
  const teachers = await open('#teachers', { reducedMotion: 'reduce', deviceScaleFactor: 1.5 });
  await teachers.screenshot({ path: 'docs/media/teachers.png' });
  await teachers.context().close();
}

await Promise.all([gif(), pages(), replayShot('city-bfs', 0.45, 'replay-bfs.png'), replayShot('city-delivery', 1, 'replay-greedy.png', true), replayShot('find-binary', 0.6, 'replay-binary.png')]);
await browser.close();
await vite.close();
await local.close();
process.exit(0);
