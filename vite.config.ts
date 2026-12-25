import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * Emits a service worker that precaches every file of the build, so the game
 * keeps working in a classroom without internet after the first visit.
 */
function offline(): Plugin {
  return {
    name: 'algoquest-offline',
    apply: 'build',
    generateBundle(_options, bundle) {
      // Browsers that run this game all support woff2, so skip the old .woff copies.
      const built = Object.keys(bundle).filter((f) => !f.endsWith('.woff'));
      const files = ['./', ...built.filter((f) => f !== 'index.html'), ...readdirSync('public').filter((f) => f !== 'og.png')];
      const hash = createHash('sha256').update(files.join('|')).update(readFileSync('index.html'));
      for (const f of readdirSync('public')) hash.update(readFileSync(`public/${f}`));
      const source = readFileSync('src/sw.js', 'utf8')
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__FILES__', JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [offline()],
  build: { target: 'es2022' },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30_000 },
});
