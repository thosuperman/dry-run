/// <reference types="vitest" />
import { defineConfig, Plugin } from 'vite';
import { rmSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Local GRID packs are restricted data: they may be served by the dev server on this machine,
 *  but must never end up in a production build that could be deployed. */
function stripRestrictedPacks(): Plugin {
  return {
    name: 'strip-restricted-packs',
    apply: 'build',
    closeBundle() {
      const local = join(import.meta.dirname, 'dist', 'packs', 'local');
      if (existsSync(local)) rmSync(local, { recursive: true, force: true });
      const packs = join(import.meta.dirname, 'dist', 'packs');
      if (!existsSync(packs)) return;
      for (const dir of readdirSync(packs)) {
        const d = join(packs, dir);
        for (const f of readdirSync(d)) {
          if (!f.endsWith('.json')) continue;
          const head = readFileSync(join(d, f), 'utf8').slice(0, 400);
          if (!/"mode":\s*"synthetic"/.test(head)) throw new Error(`refusing to ship non-synthetic pack ${dir}/${f}`);
        }
      }
    },
  };
}

// Unit tests live next to the code; e2e/*.spec.ts belong to Playwright and must not be collected by Vitest.
export default defineConfig({ base: './', build: { outDir: 'dist' }, plugins: [stripRestrictedPacks()], test: { include: ['src/**/*.test.ts'] } });
