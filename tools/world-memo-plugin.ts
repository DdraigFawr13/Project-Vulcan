// Vite plugin for test runs only (vitest.config.ts): wraps the engine's `createWorld` so a worker
// makes each new world once and hands out copies (tools/world-memo.ts). The engine's source is
// unchanged and the app's build never loads this. It fails the run if `createWorld` is renamed,
// so the saving can never silently stop.
import type { Plugin } from 'vite';

const FILE = '/src/engine/sim/world.ts';
const HEAD = 'export function createWorld(sim: Sim, seed: string, look = 0): WorldState {';

export function rememberWorlds(): Plugin {
  const memo = new URL('./world-memo.ts', import.meta.url).pathname;
  return {
    name: 'vulcan-remember-worlds',
    enforce: 'pre',
    transform(code, id) {
      if (!id.split('?')[0]!.endsWith(FILE)) return undefined;
      if (!code.includes(HEAD)) throw new Error(`rememberWorlds: no "${HEAD}" in ${FILE}.`);
      const fresh = code.replace(
        HEAD,
        HEAD.replace('export function createWorld', 'function freshWorld'),
      );
      return {
        code:
          // On the first line, so the file's own lines keep their numbers in stack traces.
          `import { remembered } from ${JSON.stringify(memo)}; ${fresh}\n` +
          `export function createWorld(sim: Sim, seed: string, look = 0): WorldState {\n` +
          `  return remembered(freshWorld, sim, seed, look);\n}\n`,
        map: null,
      };
    },
  };
}
