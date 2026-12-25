// Opens every link in the README, the Devpost text and the live game's pages.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const site = 'https://algoquest-lake.vercel.app/';
const repo = 'https://github.com/Kuzemskyi-Maksym/algoquest';
const found = new Map();
const add = (url, where) => found.set(url, [...(found.get(url) ?? []), where]);
for (const file of ['README.md', 'docs/devpost.md']) {
  const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');
  for (const [, url] of text.matchAll(/\]\(([^)\s]+)\)/g)) add(url.startsWith('http') ? url : `${repo}/blob/main/${file.startsWith('docs/') ? 'docs/' : ''}${url}`, file);
  for (const [url] of text.matchAll(/https?:\/\/[^\s)`\]]+/g)) add(url, file);
}
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(site);
for (const hash of ['', '#map', '#about']) {
  await page.goto(site + hash);
  await page.locator('main h1').waitFor();
  for (const url of await page.locator('a[href^="http"]').evaluateAll((all) => all.map((a) => a.href))) add(url, `game ${hash || 'home'}`);
}
await browser.close();
const results = await Promise.all([...found].map(async ([url, where]) => {
  const status = await fetch(url).then((r) => r.status, (e) => e.message);
  return { url, status, where: [...new Set(where)].join(', ') };
}));
for (const r of results) console.log(r.status, r.url, `(${r.where})`);
process.exit(results.every((r) => r.status === 200) ? 0 : 1);
