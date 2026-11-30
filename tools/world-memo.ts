// Test runs only (vitest.config.ts `rememberWorlds`): a new world made once per worker for each
// sim and seed, and a copy of it handed out after that. `createWorld` reads only the sim's
// content and systems, the seed and the look (GAME-01), and a new world is plain data, the same
// structuredClone the saves use, so a copy is the world a fresh call would make; making one is
// about 0.3 s alone and a copy about 5 ms. The first call hands out a copy too, so no test ever
// holds the remembered world. `VULCAN_WORLD_MEMO=off` turns it off to compare.

type Make<S, W> = (sim: S, seed: string, look: number) => W;

const on = process.env['VULCAN_WORLD_MEMO'] !== 'off';
const made = new WeakMap<object, WeakMap<object, Map<string, unknown>>>();
let makes = 0;

/** How many worlds this worker has made through `remembered`: for its own test. */
export const madeSoFar = (): number => makes;

/** The world `make(sim, seed, look)` returns, from this worker's first such call. Keyed by the
 * sim's content and systems (not the sim), so files that each call `createSim(content)` share. */
export function remembered<
  S extends { content: object; systems: object; recentDays: number; hooks: object },
  W,
>(make: Make<S, W>, sim: S, seed: string, look: number): W {
  // A sim with a hook plugged in may watch the first lines being written: make it fresh.
  if (!on || Object.keys(sim.hooks).length) return make(sim, seed, look);
  let bySystems = made.get(sim.content);
  if (!bySystems) made.set(sim.content, (bySystems = new WeakMap()));
  let worlds = bySystems.get(sim.systems);
  if (!worlds) bySystems.set(sim.systems, (worlds = new Map()));
  const key = `${sim.recentDays}|${look}|${seed}`;
  if (!worlds.has(key)) {
    worlds.set(key, make(sim, seed, look));
    makes += 1;
  }
  return structuredClone(worlds.get(key)) as W;
}
