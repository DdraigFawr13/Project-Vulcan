// The engine for Node tools, built once into a single file and loaded: the region reads the Story
// Generator package (V-031), whose TypeScript source Node won't strip inside node_modules. A built
// file runs a game day about a fifth faster than Vite's module runner did (speed pass, V-425), as
// calls between modules are plain calls, as they are in the game.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { root } from './lib.mjs';

// Each run builds into a folder of its own, so two tools started together never share a half-written
// file; it is only read once.
const cache = `${root}node_modules/.cache/`;
mkdirSync(cache, { recursive: true });
const outDir = mkdtempSync(join(cache, 'vulcan-engine-'));
try {
  await build({
    root,
    configFile: false,
    publicDir: false,
    logLevel: 'error',
    ssr: { noExternal: true },
    build: {
      ssr: `${root}tools/engine-entry.ts`,
      outDir,
      minify: false,
      target: 'node24',
      rollupOptions: { output: { entryFileNames: 'engine.mjs' } },
    },
  });
} catch (error) {
  rmSync(outDir, { recursive: true, force: true });
  throw error;
}
/** Every export of tools/engine-entry.ts. */
export const engine = await import(pathToFileURL(join(outDir, 'engine.mjs')).href);
rmSync(outDir, { recursive: true, force: true });
