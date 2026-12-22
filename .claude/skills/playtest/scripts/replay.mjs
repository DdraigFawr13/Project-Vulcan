#!/usr/bin/env node
// Replay a playtest run and save what the screen shows:
//   node replay.mjs <runDir> --to <step> --out <png> [--url <url>]   one step
//   node replay.mjs <runDir> --notes <dir> [--url <url>]             <dir>/<F#>.png at every note, in one pass
// --url serves the same build from another address than the run's (another port, another clone).
// It reruns actions.jsonl with the run's seed, so the driver gets the same calls with the same timings.
// App timers and data are not seeded, so the same inputs may still give different screens.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { perform, VIEWS } from './harness.mjs';
import { createRng } from './pace.mjs';

const SETTLE_MS = 3000; // the harness always waits for its 3 s look before the tester's next call

/**
 * @param {{runDir:string, to?:number, url?:string, onNote?:(id:string, png:Buffer, same:boolean)=>void, driverFactory:Function, sleep?:(ms:number)=>Promise<void>}} opts
 *   `onNote` gets the screen at each note, and whether it is pixel for pixel the one the tester saw.
 * @returns {Promise<Buffer>} the screenshot after step `to`.
 */
export async function replayRun({ runDir, to = Infinity, url, onNote, driverFactory, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const { config } = JSON.parse(readFileSync(join(runDir, 'run.json'), 'utf8'));
  const size = VIEWS[config.view];
  const lines = readFileSync(join(runDir, 'actions.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const driver = await driverFactory({ ...config, ...size, url: url ?? config.url });
  if (driver.missing) throw new Error('playwright missing: run npm i -g playwright');
  const rng = createRng(config.seed);
  const cursor = { x: Math.floor(size.width / 2), y: Math.floor(size.height / 2) };
  let seen = null; // the hash of the tester's last screen
  try {
    for (const a of lines) {
      if (a.noted && a.step <= to && onNote) {
        const png = await driver.screenshot();
        onNote(a.noted, png, createHash('sha256').update(png).digest('hex') === seen);
      }
      if (a.refused || a.noted || a.step > to) continue;
      seen = a.hash ?? seen;
      if (a.tool === 'done' || a.tool === 'note') continue;
      if (rng.state !== a.rng) throw new Error(`step ${a.step}: PRNG state ${rng.state} does not match the run's ${a.rng}`);
      if (a.tool === 'look') continue;
      if (a.tool === 'wait') {
        await sleep(Math.round(a.args.seconds * 1000));
        continue;
      }
      await perform(a.tool, a.args, { driver, rng, pause: sleep, cursor });
      await sleep(SETTLE_MS);
    }
    return await driver.screenshot();
  } finally {
    await driver.close();
  }
}

// realpath: the master runs these through a symlinked skill folder.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const [runDir, ...rest] = process.argv.slice(2);
  const opt = (name) => {
    const i = rest.indexOf(name);
    return i >= 0 ? rest[i + 1] : undefined;
  };
  const to = Number(opt('--to'));
  const out = opt('--out');
  const notes = opt('--notes');
  const url = opt('--url');
  if (!runDir || !(notes || (Number.isInteger(to) && out))) {
    console.error('usage: node replay.mjs <runDir> (--to <step> --out <png> | --notes <dir>) [--url <url>]');
    process.exit(2);
  }
  const { createDriver } = await import('./driver.mjs');
  if (notes) {
    mkdirSync(notes, { recursive: true });
    const onNote = (id, png, same) => {
      writeFileSync(join(notes, `${id}.png`), png);
      console.log(`${id} ${join(notes, `${id}.png`)}: ${same ? 'the same screen as the tester saw' : "differs from the tester's screen"}`);
    };
    await replayRun({ runDir, url, onNote, driverFactory: createDriver });
  } else {
    writeFileSync(out, await replayRun({ runDir, to, url, driverFactory: createDriver }));
    console.log(`wrote ${out}`);
  }
}
