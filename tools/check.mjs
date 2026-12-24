// `npm run check`: every local check, the unit tests alongside the later steps, with step timings
// against its budget (RULES.md VR-67). Stops at the first failure (the tests' at their end); warns,
// never fails, on time alone. The quick check leaves
// out the slow and the long test files listed in vitest.config.ts; `npm run check:full` (`--full`)
// leaves out only the long ones, run once before a PR is marked ready; `npm run check:all`
// (`--all`) runs every file, and CI's core job runs it.
import { appendFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { root } from './lib.mjs';
import { writeStamp } from './ready-gate.mjs';

const all = process.argv.includes('--all');
const full = all || process.argv.includes('--full');
const tier = all ? 'all' : full ? 'full' : 'quick';
// The every-file tier is CI's, on its two-core runner: its budget is CI's 5 minutes (VR-25).
const budgetSeconds = { quick: 40, full: 120, all: 300 }[tier];
const steps = [
  ['ai-master', 'node .claude/master/sync.mjs --check'],
  // Its own cache file: Prettier run without --cache (one file formatted by hand) deletes the
  // default one, and the next check then read every file again, 12 s for 2 (V-423).
  [
    'format',
    'npx prettier --check --cache --cache-location node_modules/.cache/check/prettier.json .',
  ],
  ['typecheck', 'npx tsc --noEmit'],
  ['boundaries', 'node tools/check-boundaries.mjs'],
  ['limits', 'node tools/check-limits.mjs'],
  ['shape', 'node tools/check-shape.mjs'],
  ['codemap', 'node tools/codemap.mjs --check'],
  ['reading', 'node tools/reading-cost.mjs'],
  ['build', 'npx vite build --logLevel warn'],
];
const unit = `VULCAN_TESTS=${tier} npx vitest run`;

const times = [];
const start = Date.now();
const fail = (name, status) => {
  process.stderr.write(`\ncheck FAIL at ${name}\n`);
  process.exit(status ?? 1);
};
const run = (name, command) => {
  const t = Date.now();
  const done = spawnSync(command, { cwd: root, shell: true, stdio: 'inherit' });
  times.push(`${name} ${((Date.now() - t) / 1000).toFixed(1)}s`);
  return done.status;
};
// The format check runs first and alone: beside the tests' workers it took 3 to 17 s, alone 2 s.
for (const [name, command] of steps.slice(0, 2)) {
  const status = run(name, command);
  if (status !== 0) fail(name, status);
}
// The unit tests then run alongside the other steps (2026-11-30): those are mostly one core for
// about 10 s, the tests keep every core busy, so side by side the check ends near the tests' own
// time. Their output is held and printed in one piece when they end, after the steps' own output.
const t0 = Date.now();
const tests = spawn(unit, {
  cwd: root,
  shell: true,
  detached: true,
  stdio: ['ignore', 'pipe', 'pipe'],
});
const held = [];
tests.stdout.on('data', (b) => held.push(b));
tests.stderr.on('data', (b) => held.push(b));
const testsDone = new Promise((done) => tests.on('close', (code) => done(code)));
for (const [name, command] of steps.slice(2)) {
  const status = run(name, command);
  if (status !== 0) {
    // The whole group, so vitest's workers stop too.
    try {
      process.kill(-tests.pid, 'SIGTERM');
    } catch {}
    fail(name, status);
  }
}
const code = await testsDone;
process.stdout.write(Buffer.concat(held));
times.push(`unit ${((Date.now() - t0) / 1000).toFixed(1)}s (alongside)`);
if (code !== 0) fail('unit', code);
const total = (Date.now() - start) / 1000;
const line = `${full ? `${tier} ` : ''}check passed in ${total.toFixed(1)}s: ${times.join(', ')}`;
process.stdout.write(`\n${line}\n`);
// The ready gate (tools/ready-gate.mjs) lets a PR be marked ready only after this on its commit.
if (all && !process.env.CI) process.stdout.write(`${writeStamp()}\n`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
if (total > budgetSeconds)
  process.stdout.write(
    `warn: over the ${budgetSeconds}s budget; log it as OVER (RULES.md VR-47).\n`,
  );
