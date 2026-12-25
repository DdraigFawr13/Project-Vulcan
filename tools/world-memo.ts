// Test runs only (vitest.config.ts `rememberWorlds`): a new world made once per worker for each
// sim and seed, and a copy of it handed out after that. `createWorld` reads only the sim's
// content and systems, the seed and the look (GAME-01), and a new world is plain data, the same
// structuredClone the saves use, so a copy is the world a fresh call would make; making one is
// about 0.3 s alone and a copy about 5 ms. The first call hands out a copy too, so no test ever
// holds the remembered world. `VULCAN_WORLD_MEMO=off` turns it off to compare.
//
// A world made by the game's own systems, and the Story Generator history behind a valley, are also
// kept on disk (tools/disk-memo.ts), for the other workers and the next run. A world's stamp is the
// engine's source, so any edit there makes them all afresh; its key holds a hash of the content it
// was made from. A history's stamp is the package's own files, and its key everything it was given,
// so it outlives an edit of the engine. CI starts with no cache and makes each at least once.
import { hashFiles, hashOf, onDisk } from './disk-memo.ts';

type Make<S, W> = (sim: S, seed: string, look: number) => W;

const on = process.env['VULCAN_WORLD_MEMO'] !== 'off';
const made = new WeakMap<object, WeakMap<object, Map<string, unknown>>>();
let makes = 0;
let own: object | undefined;
/** Names the game's own system list: only worlds of exactly these are kept on disk, since a test's
 * own system is code no hash here covers. */
export const keepWorldsOf = (systems: object): void => void (own = systems);

const once = <T>(make: () => T): (() => T) => {
  let kept: { v: T } | undefined;
  return () => (kept ??= { v: make() }).v;
};
const engineStamp = once(() =>
  hashFiles(['src/engine', 'tools/world-memo.ts', 'tools/disk-memo.ts', 'package-lock.json']),
);
const packageStamp = once(() =>
  hashFiles(['node_modules/story-generator/src', 'tools/disk-memo.ts']),
);
const contents = new WeakMap<object, string>();
function contentHash(content: object): string {
  let hash = contents.get(content);
  if (!hash) contents.set(content, (hash = hashOf(JSON.stringify(content))));
  return hash;
}

/** The Story Generator's `make(...given)`, all of it plain data, from disk when it is there. */
export function rememberedStory<A extends readonly unknown[], W>(
  make: (...given: A) => W,
  ...given: A
): W {
  if (!on) return make(...given);
  return onDisk('stories', packageStamp(), JSON.stringify(given), () => make(...given));
}

/** How many worlds this worker has made, or read from disk, through `remembered`: for its own test. */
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
    const fresh = () => make(sim, seed, look);
    const disk = sim.systems === own;
    const full = () => `${key}|${contentHash(sim.content)}`;
    worlds.set(key, disk ? onDisk('worlds', engineStamp(), full(), fresh) : fresh());
    makes += 1;
  }
  return structuredClone(worlds.get(key)) as W;
}
