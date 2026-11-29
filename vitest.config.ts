import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';

// Three tiers (RULES.md VR-67). The quick `npm run check` (VULCAN_TESTS=quick) leaves out the slow
// and the long files; `npm run check:full` (VULCAN_TESTS=full) leaves out only the long ones; CI's
// `npm run check:all` runs every file. Direct runs (`npx vitest run <file>`, `npm run
// test:related`) always include them.
// Month-long colony runs and slower: out of the quick tier.
const slowFiles = [
  // The lamp (P5.13): two eight-day runs with dusk at 15:00.
  'src/engine/lamp/lamp.test.ts',
  // The chandler (V-135): colonies of six and twelve days (the hearth is lit from day 3 or 4).
  'src/engine/crafts/chandle.test.ts',
  // The skeps (P5.13): two runs of a few days from the first field to the first honey.
  'src/engine/bees/bees.test.ts',
  // The mill and harvest home (5B Bundle 4): a 240-day run on anvil.
  'src/engine/build/mill.test.ts',
  // Tan pits (5B Bundle 5): a short run to pits built and leather tanned.
  'src/engine/build/pits.test.ts',
  'src/worker/furniture.test.ts',
  'src/engine/herding/wild.test.ts',
  'src/engine/flock/flock.test.ts',
  'src/engine/herding/herd.test.ts',
  'src/engine/sim/skip.test.ts',
  // A 136-day run (Bundle 1's field views): 15 s of the quick tier's 37 s (P4.9).
  'src/worker/fields.test.ts',
  // Strangers and homes on the page's side (P5.9, P5.14): one run of about 25 days on anvil/1.
  'src/worker/strangers.test.ts',
  // Worn paths and roads (P5.10): a run to the first cottage, then a road laid.
  'src/engine/build/roads.test.ts',
  // Moved out of the quick tier to fit `npm run check` under 40 s (VR-67, 2026-11-18): colony runs
  // of 10 to 30 days (smithy, well, Work priorities).
  'src/engine/build/smithy.test.ts',
  'src/engine/build/well.test.ts',
  'src/engine/band/priority.test.ts',
  // Refactor plan proposal 3 (2026-11-19): colony runs of 1 to 15 days that share what they can inside
  // each file but still held the quick tier at 40 s (5 to 8 s each with their worlds).
  'src/worker/memoryview.test.ts',
  'src/worker/build.test.ts',
  'src/worker/metal.test.ts',
  'src/worker/mine.test.ts',
  'src/engine/build/build.test.ts',
  'src/engine/crafts/smelt.test.ts',
  'src/engine/crafts/cure.test.ts',
  'src/engine/build/blight.test.ts',
  'src/worker/fires.test.ts',
  'src/engine/build/fieldsoil.test.ts',
  'src/engine/build/pasture.test.ts',
  // 6B Bundle 3 (P6.11): three colony runs of 5 to 30 days to a thatched roof (about 5 s).
  'src/engine/crafts/thatch.test.ts',
  // 6B Bundle 4 (P6.8): five colony runs of 1 to 5 days to a shrine and its feast days (about 8 s).
  'src/engine/faith/faith.test.ts',
  // 6B Bundle 5 (P6.12): seven colony runs of 1 to 6 days at the tavern (about 6 s).
  'src/engine/inn/inn.test.ts',
];

// The longest files (6T fix A, P5, 2026-11-21): 25 files of 8 to 40 s each, 400 s of the full
// tier's 600 s of test time as measured here, which had taken check:full to 199 s against its
// 120 s. CI runs them on every ready PR; a thread that changes their system runs its file.
const longFiles = [
  'src/engine/mine/mine.test.ts',
  'src/engine/land/forage.test.ts',
  'src/engine/band/tools.test.ts',
  'src/engine/map/map.test.ts',
  'src/engine/build/houses.test.ts',
  'src/engine/fire/fire.test.ts',
  'src/engine/band/strangers.test.ts',
  'src/engine/build/fields.test.ts',
  'src/engine/wild/wild.test.ts',
  'src/worker/save.test.ts',
  'src/engine/colony/colony.test.ts',
  'src/engine/build/furniture.test.ts',
  'src/engine/health/sick.test.ts',
  'src/engine/build/stores.test.ts',
  'src/engine/mine/salt.test.ts',
  'src/engine/map/levels.test.ts',
  'src/engine/crafts/cook.test.ts',
  'src/engine/health/health.test.ts',
  'src/engine/needs/winter.test.ts',
  'src/engine/build/walls.test.ts',
  'src/engine/people/jobs.test.ts',
  'src/engine/crafts/loom.test.ts',
  'src/engine/keep/cellar.test.ts',
  'src/engine/crafts/mason.test.ts',
  'src/engine/defy/hard.test.ts',
  // 220 days on the 250-tile valley (V-202): 40 s alone, past its 60 s hook under load.
  'src/engine/build/mill.test.ts',
];

const left: Record<string, string[]> = {
  quick: [...slowFiles, ...longFiles],
  full: longFiles,
};

// Tests sit next to the code they test (RULES.md VR-49). A test over 2 s is flagged as slow (VR-46).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'tools/tests/**/*.test.ts'],
    exclude: left[process.env.VULCAN_TESTS ?? ''] ?? [],
    environment: 'node',
    // The engine's entry loads first in every worker, so the order its modules load in never
    // depends on which test file a worker ran first (tools/vitest-setup.ts).
    setupFiles: ['tools/vitest-setup.ts'],
    slowTestThreshold: 2000,
    // One worker a core. Vitest's default leaves one core for itself, which on CI's two-core
    // runner ran every file one after another (the 5A review: 238 s on two cores, 148 s with two
    // workers). Tests step the simulation on one thread, so the main thread sits idle.
    maxWorkers: availableParallelism(),
    // Colony tests step days of the full simulation; with fires (P3.6) the longest take 5 to 6 s
    // under load, so the 5 s default timed them out. Slow tests are still flagged at 2 s (VR-46).
    testTimeout: 15000,
    // One module graph for all files (phase review): a seed's Story Generator world, about 1.5 s to
    // make, is then made once for the run rather than once per file. Engine caches are derived
    // and keyed by world or content, so files cannot leak state into each other through them.
    isolate: false,
    // The Story Generator package ships TypeScript source (V-031), so Vite transforms it.
    server: { deps: { inline: ['story-generator'] } },
    // `npm run coverage` only (refactor plan proposal 2): run at each phase review, never in
    // `npm run check` or CI. `tools/coverage-summary.mjs` prints one line per system from the JSON.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/content/data/**'],
      reporter: ['text-summary', 'json-summary'],
      reportsDirectory: 'coverage',
    },
  },
});
