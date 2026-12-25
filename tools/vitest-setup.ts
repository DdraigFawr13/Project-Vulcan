// Runs before every test file (vitest.config.ts `setupFiles`). The engine's modules import each
// other in a ring (land, people, crafts, care, herding, tales, teach, defy, discover), and a few
// tables in it are filled in while their module loads: the people system's job table
// (people/jobtable.ts `JOBS`) holds the land and crafts functions, and the needs, fire and people
// systems hold tables and steps from their neighbours. Which module of the ring loads first decides
// whether those are there yet. With one module graph per worker (`isolate: false`), the first test
// file a worker happened to run picked that order for every file after it: a worker that began
// with a file importing `land/index.ts` first (people/bite.test.ts) got a job table with 20 steps
// missing, so builders never built and 2 to 47 colony tests failed in other files
// (2026-11-28, LESSONS). Loading the engine's own entry first gives every worker the app's order.
import { expect } from 'vitest';
import { SYSTEMS } from '../src/engine/index.ts';
import { keepWorldsOf } from './world-memo.ts';

keepWorldsOf(SYSTEMS);

// Typed arrays compared byte for byte (2026-11-30): `toEqual` on a world walked its map layers one
// element at a time, 3.6 s of one engine test's 4.1 s. Same answer as vitest's own check: equal
// only when both are the same kind of array holding the same values, bit for bit.
const typedArrays = (a: unknown, b: unknown): boolean | undefined => {
  if (!ArrayBuffer.isView(a) || !ArrayBuffer.isView(b) || a instanceof DataView) return undefined;
  if (a.constructor !== b.constructor || a.byteLength !== b.byteLength) return false;
  const bytes = (v: ArrayBufferView) => new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  return Buffer.compare(bytes(a), bytes(b)) === 0;
};
const flag = Symbol.for('vulcan.typedArrayTester');
// One module graph per worker (`isolate: false`): this file runs before every test file, so add it once.
if (!(globalThis as Record<symbol, unknown>)[flag]) {
  (globalThis as Record<symbol, unknown>)[flag] = true;
  expect.addEqualityTesters([typedArrays]);
}
