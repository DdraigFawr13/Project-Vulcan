// `npm run same` (6U Slice 1, V-266, V-267 q8 and q9): the sameness check. Runs picker valleys side
// by side (one process each, `tools/same-run.mjs`) for N years with the default levers, then prints
// one table: first-time order match per pair, story moments a year, ambitions set, met and failed,
// factions and their cause, leans, and grown-ups' work hours split into work, pastime and nothing,
// with the phase's done-whens under it. The table is also written to `tmp/same/table.md`.
// `npm run same -- [years] [valley...]`, default 2 years on anvil/1 smoke/2 tallow/1 crow/1.
// `npm run same -- --table [years] [valley...]` re-prints the table from the last run's JSON.
// Long runs: start it in the background (Bash `run_in_background`) and read the per-year lines.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { root } from './lib.mjs';
import { tableOf } from './same-stats.mjs';

const VALLEYS = ['anvil/1', 'smoke/2', 'tallow/1', 'crow/1'];
const YEAR_DAYS = 336;
const args = process.argv.slice(2);
const tableOnly = args[0] === '--table';
const rest = tableOnly ? args.slice(1) : args;
const years = Number(rest[0] ?? 2);
const valleys = rest.length > 1 ? rest.slice(1) : VALLEYS;
const dir = path.join(root, 'tmp/same');
const fileOf = (v) => path.join(dir, `${v.replace(/[^a-z0-9]+/gi, '-')}.json`);

/** One valley's run in its own process; resolves when it exits cleanly. */
const runOne = (valley) =>
  new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [path.join(root, 'tools/same-run.mjs'), valley, String(years), fileOf(valley)],
      { stdio: 'inherit', cwd: root },
    );
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${valley} exited with ${code}`)),
    );
  });

mkdirSync(dir, { recursive: true });
const t0 = Date.now();
if (!tableOnly) await Promise.all(valleys.map(runOne));
const runs = valleys.map((v) => JSON.parse(readFileSync(fileOf(v), 'utf8')));
// First-time order over the first three years, or the whole run when shorter (6D review's same.cjs).
// Story kinds: lines a recap would tell (importance 3 or more; 6U balance round q2).
const events = JSON.parse(readFileSync(path.join(root, 'src/content/data/events.json'), 'utf8'));
const story = new Set(events.filter((e) => (e.importance ?? 0) >= 3).map((e) => e.id));
const table = tableOf(runs, YEAR_DAYS * Math.min(3, years), story);
writeFileSync(path.join(dir, 'table.md'), `${table}\n`);
console.log(`\n${table}\n\n(${Math.round((Date.now() - t0) / 1000)} s; tmp/same/table.md)`);
