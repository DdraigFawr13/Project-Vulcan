import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';
import { rememberWorlds } from './tools/world-memo-plugin.ts';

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
  // Test-speed pass (2026-11-30, 6D review q10): the quick tier had grown to 126 files and 107 s
  // of unit time. With each new world made once per worker (tools/world-memo.ts) these 20 files of
  // colony runs, 4 to 18 s each under a full quick run, were still 160 s of its 250 s of test time.
  'src/engine/colony/moot.test.ts',
  'src/worker/lordview.test.ts',
  'src/engine/asks/asks.test.ts',
  'src/engine/band/road.test.ts',
  'src/engine/contest/contest.test.ts',
  'src/engine/land/scout.test.ts',
  'src/engine/land/finds.test.ts',
  'src/engine/needs/needs.test.ts',
  'src/engine/teach/school.test.ts',
  'src/worker/annals.test.ts',
  'src/engine/band/needed.test.ts',
  'src/engine/build/hall.test.ts',
  'src/engine/lord/visit.test.ts',
  'src/engine/care/apart.test.ts',
  'src/engine/band/lines.test.ts',
  'src/engine/asks/masters.test.ts',
  'src/engine/market/market.test.ts',
  'src/engine/lord/lord.test.ts',
  'src/engine/needs/clothes.test.ts',
  'src/engine/land/orewant.test.ts',
  // Then the next five, 5 to 8 s each, to bring the quick check under 40 s.
  'src/engine/land/prospect.test.ts',
  'src/engine/family/family.test.ts',
  'src/engine/family/kin.test.ts',
  'src/engine/cell/cell.test.ts',
  'src/worker/trips.test.ts',
  // Work done while the file loads, which vitest's per-test times never show: ten Story Generator
  // regions (17 s under load) and a 40-day hard winter (8 s).
  'src/engine/region/region.test.ts',
  'src/engine/defy/defy.test.ts',
  // The quick tier's fifteen slowest files (Phase 6 review, V-318), 5 to 13 s each and about 95 s
  // of its 138 s of test time under load as measured 2026-12-14, which had taken `npm run check`
  // to 45 to 60 s against its 40 s (38 to 40 s with the first eleven out, so four more).
  'src/engine/law/laws6.test.ts',
  'src/engine/bigwork/bigwork.test.ts',
  'src/engine/herding/cry.test.ts',
  'src/engine/ditch/ditch.test.ts',
  'src/engine/law/law.test.ts',
  'src/engine/land/face.test.ts',
  'src/engine/fire/air.test.ts',
  'src/engine/self/self.test.ts',
  'src/engine/lean/part2.test.ts',
  'src/engine/turning/turning.test.ts',
  'src/engine/mine/adit.test.ts',
  'src/engine/town/names.test.ts',
  'src/engine/ditch/drain.test.ts',
  'src/engine/build/pains.test.ts',
  'src/engine/build/shape.test.ts',
  // Colony runs from Phases 7 and 8 (8U fixes, V-423): the quick tier's nine slowest but the cloth
  // contrast check, 4 to 10 s each and 58 s of its 179 s of test time as measured 2026-12-24.
  'src/engine/cunning/relic.test.ts',
  'src/engine/asks/villages.test.ts',
  'src/engine/gift/cast.test.ts',
  'src/engine/band/notice.test.ts',
  'src/engine/story/story.test.ts',
  'src/engine/purpose/purpose.test.ts',
  'src/engine/defence/works.test.ts',
  'src/engine/cunning/bargain.test.ts',
  'src/engine/herding/arms.test.ts',
  // Then the next twelve, 2 to 5 s each, to bring the quick check under 40 s.
  'src/engine/asks/witch.test.ts',
  'src/engine/defence/rack.test.ts',
  'src/engine/gift/everyday.test.ts',
  'src/engine/defence/defence.test.ts',
  'src/engine/herding/fight.test.ts',
  'src/engine/dark/trick.test.ts',
  'src/engine/people/evening.test.ts',
  'src/engine/rite/fey.test.ts',
  'src/engine/defy/hear.test.ts',
  'src/worker/magicmarks.test.ts',
  'src/engine/cunning/still.test.ts',
  'src/engine/self/ambitions.test.ts',
  // A valley run beside its own copy (speed pass, V-425): about 5 s alone, over 10 s in the quick tier.
  'src/engine/sim/kept.test.ts',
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
  // 6F Slice 6 part 3: a rock store and a rock home cut out on anvil/1 (about 15 s).
  'src/engine/land/rockcut.test.ts',
  // Eight tests of three days' setup each: 15 s alone (6F Slice 6 part 4, 2026-12-14).
  'src/engine/workings/workings.test.ts',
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
  // Each new world is made once per worker and copied after (tools/world-memo.ts).
  plugins: [rememberWorlds()],
  test: {
    include: ['src/**/*.test.ts', 'tools/tests/**/*.test.ts'],
    exclude: left[process.env.VULCAN_TESTS ?? ''] ?? [],
    environment: 'node',
    // The engine's entry loads first in every worker, so the order its modules load in never
    // depends on which test file a worker ran first (tools/vitest-setup.ts).
    setupFiles: ['tools/vitest-setup.ts'],
    slowTestThreshold: 2000,
    // Transformed modules kept on disk between runs (2026-11-30): a run's start-up fell from about
    // 6 s to 3 s here. The key holds each file's content, this config and the files it imports
    // (tools/world-memo-plugin.ts among them), and the cache is dropped when the lockfile changes.
    fsModuleCache: true,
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
