// Records the demo video from docs/devpost.md: docs/video/algoquest-demo.mp4 + .srt
//   node scripts/video.mjs [scene,scene]     (needs ffmpeg; naming scenes re-records only those)
// Everything on screen is the live site, real source files and real test output.
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const run = promisify(execFile);
const SITE = 'https://algoquest-lake.vercel.app/';
const TMP = '.shots/video';
const FPS = 30;
const only = process.argv[2]?.split(',');
if (!only) rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });
mkdirSync('docs/video', { recursive: true });

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
const { findLevel } = await vite.ssrLoadModule('/src/levels/index.ts');
const t = (key) => key;
const best = (level, state) => level.rules.solve(state);

const font = (name, weight) => `@font-face{font-family:${name};font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`node_modules/@fontsource/${name}/files/${name}-latin-${weight}-normal.woff2`).toString('base64')})}`;
const FONTS = font('onest', 600) + font('balsamiq-sans', 700);
const PAPER = 'background:#f7f6ef linear-gradient(#d5dfeb 1px,transparent 1px);background-image:linear-gradient(#d5dfeb 1px,transparent 1px),linear-gradient(90deg,#d5dfeb 1px,transparent 1px);background-size:24px 24px;color:#1f2a52';
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Draws a visible pointer: screen capture has none. */
function pointer() {
  if (window !== window.top) return;
  addEventListener('DOMContentLoaded', () => {
    const dot = document.createElement('div');
    dot.style.cssText = 'position:fixed;left:0;top:0;width:26px;height:26px;margin:-13px;border-radius:50%;background:#c8322bb0;border:3px solid #fff;box-shadow:0 0 0 2px #1f2a52;z-index:99;pointer-events:none;transition:translate .22s,scale .12s;opacity:0';
    document.documentElement.append(dot);
    addEventListener('mousemove', (e) => { dot.style.opacity = '1'; dot.style.translate = `${e.clientX}px ${e.clientY}px`; }, true);
    addEventListener('mousedown', () => { dot.style.scale = '.65'; }, true);
    addEventListener('mouseup', () => setTimeout(() => { dot.style.scale = '1'; }, 120), true);
  });
}

async function point(page, locator, position) {
  // The page may still be scrolling: aim once the target stands still.
  let box = await locator.boundingBox();
  for (let old; !old || old.y !== box.y; box = await locator.boundingBox()) {
    old = box;
    await page.waitForTimeout(40);
  }
  const [x, y] = [box.x + (position?.x ?? box.width / 2), box.y + (position?.y ?? box.height / 2)];
  await page.mouse.move(x, y);
  await page.waitForTimeout(240);
  await page.mouse.down();
  await page.mouse.up();
}

async function perform(page, id, moves, pause, root = page, seed, n) {
  const level = findLevel(id);
  let state = level.rules.generate(seed ?? level.seed, n ?? level.sizes.campaign);
  const past = [];
  const canvas = root.locator('.play canvas').first();
  for (const move of moves(level, state)) {
    let sel = null;
    for (const target of level.view.targets(state, move)) {
      const w = await canvas.evaluate((e) => e.clientWidth);
      const s = level.view.draw(state, { w, t, sel, past, reveal: false, live: true }).sprites.find((k) => k.id === target);
      await point(page, canvas, { x: s.x, y: s.y });
      await page.waitForTimeout(pause);
      sel = level.view.tap(state, sel, target).sel;
    }
    past.push(state);
    state = level.rules.apply(state, move);
  }
}

const show = async (page, selector, gap = 14) => {
  await page.locator(selector).waitFor();
  await page.evaluate(([s, g]) => {
    const top = document.querySelector(s).getBoundingClientRect().top + scrollY - g;
    scrollTo({ top, behavior: 'smooth' });
  }, [selector, gap]);
};
const press = (page, name) => point(page, page.getByRole('button', { name }).first());

function code(file, from, count) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const start = lines.findIndex((l) => l.includes(from));
  const body = lines.slice(start, start + count).map((l, i) => `<i>${start + i + 1}</i>${escape(l) || ' '}`).join('\n');
  return `<style>${FONTS}i{color:#7f89a8;font-style:normal;display:inline-block;width:52px}</style><body style="margin:0;height:100vh;${PAPER}"><div style="padding:22px 60px"><h1 style="font:700 26px balsamiq-sans;margin:0 0 12px">${file}</h1><pre style="margin:0;background:#1f2a52;color:#fffef9;border-radius:12px;padding:18px 22px;font:600 17px/1.42 Consolas,monospace">${body}</pre></div>`;
}

const scenes = [
  { name: 'menu', seconds: 15, hash: '', captions: [
    [0.3, 4.2, "I'm Maksym, and I tutor programming."],
    [4.4, 9.4, "My students memorise algorithms, but they don't feel them."],
    [9.6, 14.8, 'So I made a game where you are the algorithm.'],
  ], act: async () => {} },

  { name: 'sort', seconds: 31, hash: '#play/sort-swap', captions: [
    [0.3, 6, 'Sort these crates with as few swaps as you can.'],
    [6.2, 11.4, 'The first swap was wasted, so this will cost a star.'],
    [11.6, 15, 'Now watch the algorithm on the same crates.'],
    [15.2, 22.4, 'My moves on the left, selection sort on the right.'],
    [22.6, 30.8, 'Bubble sort needs 20 swaps on the same crates.'],
  ], act: async (page, at) => {
    await page.waitForTimeout(900);
    await perform(page, 'sort-swap', (level, state) => {
      const wasted = level.rules.legalMoves(state).find((m) => level.rules.target(level.rules.apply(state, m)) > level.rules.target(state));
      return [wasted, ...best(level, level.rules.apply(state, wasted))];
    }, 170);
    await page.locator('.results').waitFor();
    await show(page, '.results');
    await at(12.6);
    await press(page, 'Watch the algorithm');
    await show(page, '.replay');
    await at(22);
    await point(page, page.locator('.replay .pills label').nth(1));
    await page.waitForTimeout(300);
    await page.getByRole('button', { name: 'Speed' }).click();
  } },

  { name: 'search', seconds: 20, hash: '#play/find-binary', captions: [
    [0.3, 5, 'In the library, open the middle book first.'],
    [5.2, 10, 'One look rules out half of the shelf.'],
    [10.2, 14, '15 books take at most 4 looks.'],
    [14.2, 19.8, 'This tree shows every question I could have asked.'],
  ], act: async (page, at) => {
    await page.waitForTimeout(1500);
    await perform(page, 'find-binary', best, 1450);
    await page.locator('.results').waitFor();
    await show(page, '.results');
    await at(13.4);
    await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
  } },

  { name: 'waves', seconds: 17, hash: '#play/city-bfs', captions: [
    [0.3, 4.8, 'In the city, find the shortest way to the flag.'],
    [5, 11.6, 'Breadth-first search spreads like a wave until it touches the flag.'],
    [11.8, 16.8, 'Then it walks the shortest way: 15 steps.'],
  ], act: async (page) => {
    const level = findLevel('city-bfs');
    let s = level.rules.generate(level.seed, level.sizes.campaign);
    await show(page, '.hud');
    await page.locator('.play canvas').focus();
    await page.waitForTimeout(900);
    for (const to of best(level, s)) {
      const d = to - s.at;
      await page.keyboard.press(d === 1 ? 'ArrowRight' : d === -1 ? 'ArrowLeft' : d > 0 ? 'ArrowDown' : 'ArrowUp');
      s = level.rules.apply(s, to);
      await page.waitForTimeout(150);
    }
    await page.locator('.results').waitFor();
    await page.getByRole('button', { name: 'Watch the algorithm' }).click();
    await page.getByRole('button', { name: 'Speed' }).click();
    await show(page, '.replay');
  } },

  { name: 'greedy', seconds: 9, hash: '#play/city-delivery', captions: [
    [0.2, 4.2, 'Going to the nearest house first feels clever…'],
    [4.4, 8.8, '…but it takes 54 minutes. The best route takes 39.'],
  ], before: async (page) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => scrollTo(0, document.querySelector('.hud').offsetTop));
    await perform(page, 'city-delivery', (level, state) => level.rules.rivals(state)[0].moves, 20);
    await page.getByRole('button', { name: 'Watch the algorithm' }).click();
    await page.locator('.transport input').fill('0');
    await page.evaluate(() => scrollTo({ top: document.querySelector('.replay .sides').getBoundingClientRect().top + scrollY - 14, behavior: 'instant' }));
    await page.waitForTimeout(4300);
  }, act: async (page) => {
    await page.evaluate(() => document.querySelector('.transport .main').click());
  } },

  { name: 'teachers', seconds: 13, hash: '#teachers', captions: [
    [0.3, 6, 'Teachers choose a puzzle, a size and a seed…'],
    [6.2, 12.8, '…and send a link. Every student gets the same numbers.'],
  ], act: async (page, at) => {
    await page.waitForTimeout(1200);
    const range = page.getByLabel(/Size/);
    for (const n of [7, 6]) {
      await range.fill(String(n));
      await page.waitForTimeout(500);
    }
    await page.waitForTimeout(500);
    await press(page, 'New seed');
    await page.waitForTimeout(900);
    await page.getByLabel('Seed', { exact: true }).fill('1234');
    await at(6.4);
    await page.getByRole('button', { name: 'Copy link' }).evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    await page.waitForTimeout(900);
    await press(page, 'Copy link');
  } },

  { name: 'phone', seconds: 8, captions: [
    [0.2, 7.8, 'It opens in a phone browser. No accounts, nothing to install.'],
  ], html: `<style>${FONTS}</style><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;gap:70px;${PAPER}"><p style="font:700 34px/1.35 balsamiq-sans;width:460px;overflow-wrap:anywhere">algoquest-lake.vercel.app<br>#play/sort-swap<br>?seed=1234&amp;n=6</p><iframe src="${SITE}#play/sort-swap?seed=1234&n=6" style="width:360px;height:584px;border:9px solid #1f2a52;border-radius:30px;background:#f7f6ef"></iframe>`,
  act: async (page) => {
    const phone = page.frameLocator('iframe');
    await phone.locator('.hud').evaluate((e) => e.scrollIntoView({ behavior: 'smooth' }));
    await page.waitForTimeout(900);
    await perform(page, 'sort-swap', best, 260, phone, 1234, 6);
  } },

  { name: 'rules', seconds: 8, captions: [
    [0.2, 7.8, 'Each level type has its own rules, generator and solver.'],
  ], html: () => code('src/core/level.ts', 'export interface Rules', 21), act: async () => {} },

  { name: 'judge', seconds: 8, captions: [
    [0.2, 7.8, 'An exhaustive search that knows only the rules checks the solvers.'],
  ], html: () => code('tests/helpers.ts', 'export function bruteForce', 21), act: async () => {} },

  { name: 'tests', seconds: 8, captions: [
    [0.2, 7.8, 'Every generator is tested on 1,000 seeds.'],
  ], html: (output) => `<style>${FONTS}</style><body style="margin:0;height:100vh;${PAPER}"><div style="padding:22px 60px"><h1 style="font:700 26px balsamiq-sans;margin:0 0 12px">npm test</h1><pre style="margin:0;background:#1f2a52;color:#fffef9;border-radius:12px;padding:18px 22px;font:600 17px/1.5 Consolas,monospace">${escape(output)}</pre></div>`, act: async () => {} },

  { name: 'end', seconds: 13, hash: '', captions: [
    [0.3, 6, 'Free, works offline, in English and Ukrainian.'],
    [6.2, 12.8, 'Play it now: algoquest-lake.vercel.app'],
  ], before: async (page) => {
    // Same menu, with the address in place of the introduction.
    await page.evaluate(() => {
      document.querySelector('.pitch').remove();
      document.querySelector('.lead .btn').outerHTML = '<p style="font:700 2.1rem var(--hand);background:var(--mark);border:2px solid;border-radius:10px;padding:12px 18px;width:max-content">algoquest-lake.vercel.app</p>';
    });
  }, act: async () => {} },
];

const args = ['--force-device-scale-factor=1.5', '--window-size=1280,620', '--hide-scrollbars'];
const problems = [];

async function film(scene, testOutput) {
  const browser = await chromium.launch({ args });
  const context = await browser.newContext({ viewport: null, locale: 'en-US', permissions: ['clipboard-read', 'clipboard-write'] });
  await context.addInitScript(() => {
    try { localStorage['algoquest.v1'] ??= JSON.stringify({ tutorial: true, badges: ['first', 'watcher', 'halver', 'greedy'], settings: { motion: true } }); } catch { /* blank page */ }
  });
  await context.addInitScript(pointer);
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`${scene.name}: ${e.message}`));
  if (scene.html) await page.setContent(typeof scene.html === 'function' ? scene.html(testOutput) : scene.html, { waitUntil: 'networkidle' });
  else {
    await page.goto(SITE + scene.hash);
    await page.locator('main h1').waitFor();
  }
  await page.evaluate(() => document.fonts.ready);
  await scene.before?.(page);

  const cdp = await context.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => {
    frames.push({ time: f.metadata.timestamp, data: f.data });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => undefined);
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 930 });
  const begin = Date.now();
  const at = (s) => page.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - begin)));
  await scene.act(page, at);
  const used = (Date.now() - begin) / 1000;
  if (used > scene.seconds) problems.push(`${scene.name}: action took ${used.toFixed(1)} s of ${scene.seconds}`);
  await at(scene.seconds);
  await cdp.send('Page.stopScreencast');
  await browser.close();

  const start = begin / 1000;
  const list = [];
  frames.forEach((f, i) => {
    const file = `${scene.name}-${String(i).padStart(5, '0')}.jpg`;
    writeFileSync(`${TMP}/${file}`, Buffer.from(f.data, 'base64'));
    const from = i ? Math.max(0, f.time - start) : 0;
    const to = i + 1 < frames.length ? Math.max(0, frames[i + 1].time - start) : scene.seconds + 1;
    if (to > from) list.push(`file ${file}\nduration ${(to - from).toFixed(4)}`);
  });
  writeFileSync(`${TMP}/${scene.name}.txt`, list.join('\n'));
  return frames.length;
}

/** Caption bars, 1920x150, placed under the picture so they never cover the game. */
async function captionBars(list) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 150 } });
  for (const scene of list) {
    for (const [i, text] of ['', ...scene.captions.map((c) => c[2])].entries()) {
      await page.setContent(`<style>${FONTS}</style><body style="margin:0;height:150px;background:#1f2a52;color:#fff;display:grid;place-items:center;font:600 47px onest"><span>${escape(text)}</span>`);
      const width = await page.evaluate(() => document.fonts.ready.then(() => document.querySelector('span').offsetWidth));
      if (width > 1840) problems.push(`caption too wide: ${text}`);
      await page.screenshot({ path: `${TMP}/${scene.name}-cap${i}.png` });
    }
  }
  await browser.close();
}

async function encode(scene) {
  const caps = scene.captions;
  const inputs = [0, ...caps.map((_, i) => i + 1)].flatMap((i) => ['-loop', '1', '-framerate', String(FPS), '-i', `${TMP}/${scene.name}-cap${i}.png`]);
  let graph = `[0:v]fps=${FPS},scale=1920:930,pad=1920:1080:0:0,setsar=1[v0];[v0][1:v]overlay=0:930[c0]`;
  caps.forEach(([from, to], i) => { graph += `;[c${i}][${i + 2}:v]overlay=0:930:enable='between(t,${from},${to})'[c${i + 1}]`; });
  await run('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-i', `${TMP}/${scene.name}.txt`, ...inputs, '-filter_complex', graph,
    '-map', `[c${caps.length}]`, '-t', String(scene.seconds), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-pix_fmt', 'yuv420p', '-threads', '3', `${TMP}/${scene.name}.mp4`]);
}

const chosen = scenes.filter((s) => !only || only.includes(s.name));
let testOutput = '';
if (chosen.some((s) => s.name === 'tests')) {
  const { stdout } = await run('node', ['node_modules/vitest/vitest.mjs', 'run', '--reporter=default'], { env: { ...process.env, NO_COLOR: '1' } });
  testOutput = stdout.split('\n').filter((l) => /tests\/|Test Files|Tests /.test(l)).join('\n');
}
await captionBars(chosen);
// Three at a time: more would drop frames.
const queue = [...chosen].sort((a, b) => b.seconds - a.seconds);
await Promise.all([0, 1, 2].map(async () => {
  for (let scene = queue.shift(); scene; scene = queue.shift()) {
    const count = await film(scene, testOutput);
    await encode(scene);
    console.log(`${scene.name}: ${count} frames`);
  }
}));
await vite.close();

if (scenes.every((s) => existsSync(`${TMP}/${s.name}.mp4`))) {
  writeFileSync(`${TMP}/all.txt`, scenes.map((s) => `file ${s.name}.mp4`).join('\n'));
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-i', `${TMP}/all.txt`, '-c', 'copy', '-movflags', '+faststart', 'docs/video/algoquest-demo.mp4']);
  const stamp = (s) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23).replace('.', ',');
  let offset = 0;
  let k = 0;
  const srt = scenes.flatMap((s) => {
    const part = s.captions.map(([from, to, text]) => `${++k}\n${stamp(offset + from)} --> ${stamp(offset + to)}\n${text}\n`);
    offset += s.seconds;
    return part;
  });
  writeFileSync('docs/video/algoquest-demo.srt', srt.join('\n'));
}
console.log(problems.length ? `PROBLEMS\n${problems.join('\n')}` : 'ok');
process.exit(problems.length ? 1 : 0);
