#!/usr/bin/env node
// Set up one blind playtest run in the tester's session, before the gate is on (spec, "Tester session and gate").
//   node tester-setup.mjs '<request json>'
// Prints only `ready` or `failed: <step>`; nothing about the app. Steps: checkout, data, install, serve, folder,
// browser, harness, gate. The request: { runId, commit, view, seed, maxActions?, stuckAfter?, maxMinutes?, parent,
// brief (base64 of brief.md), page?, dir?, data? }. `page` is a repo-relative static page opened as a file: URL
// instead of the project's dev server (the master's fixture uses it). `dir` is the app's folder when its
// package.json isn't at the repo's root. `data` is a .tar.gz of built files git ignores, unpacked at the root.
// Run it in the session's first turn and invoke the gate skill in the next one: Claude Code lists a skill
// written mid-turn only from the following turn (live checks 2026-12-21 and 22).
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { browserStarts } from './driver.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SAFE_PATH = /^\/[\w./-]+$/;
const repoPath = (p) => p === undefined || (typeof p === 'string' && /^[\w][\w./-]*$/.test(p) && !p.includes('..'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class StepFailed extends Error {}
const fail = (step) => {
  throw new StepFailed(step);
};

/** Check the request's fields; returns the run config defaults filled in, or throws `failed: request`. */
export function readRequest(text) {
  let r;
  try {
    r = JSON.parse(text);
  } catch {
    fail('request');
  }
  const ok =
    r &&
    /^[\w.-]+$/.test(String(r.runId ?? '')) &&
    /^[0-9a-f]{7,40}$/.test(String(r.commit ?? '')) &&
    ['desktop', 'phone'].includes(r.view) &&
    Number.isInteger(r.seed) &&
    typeof r.parent === 'string' &&
    /^[\w-]+$/.test(r.parent) &&
    typeof r.brief === 'string' &&
    repoPath(r.page) &&
    repoPath(r.dir) &&
    (r.data === undefined || (typeof r.data === 'string' && SAFE_PATH.test(r.data) && !r.data.includes('..') && r.data.endsWith('.tar.gz')));
  if (!ok) fail('request');
  return { maxActions: 60, stuckAfter: 10, maxMinutes: 30, ...r };
}

function freePort() {
  return new Promise((ok, no) => {
    const s = createServer();
    s.once('error', no);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
}

async function waitFor(check, ms, every = 250) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await check()) return true;
    await sleep(every);
  }
  return false;
}

// Session hooks don't run in project threads, so the tester has the container's Node, not the project's pin.
// `engine-strict` would refuse the install over that; what is under test runs in the browser.
const ENV = { ...process.env, npm_config_engine_strict: 'false' };

const INSTALL = [
  ['package-lock.json', 'npm', ['ci']],
  ['pnpm-lock.yaml', 'pnpm', ['install', '--frozen-lockfile']],
  ['yarn.lock', 'yarn', ['install', '--frozen-lockfile']],
];

/**
 * @param {string} text the request JSON
 * @param {{root?:string, home?:string, harnessDir?:string, serveTimeoutMs?:number, probe?:Function}} opts
 * @returns {Promise<{ runDir: string, url: string }>} throws StepFailed with the step name
 */
export async function setup(text, { root, home = homedir(), harnessDir = HERE, serveTimeoutMs = 120_000, probe = browserStarts } = {}) {
  const req = readRequest(text);
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8' }).trim();
  try {
    root ??= execFileSync('git', ['-C', harnessDir, 'rev-parse', '--show-toplevel'], { stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8' }).trim();
  } catch {
    fail('checkout');
  }
  harnessDir = resolve(harnessDir);
  const runDir = join(root, '.playtest', 'runs', req.runId);
  if (![root, harnessDir, runDir, home].every((p) => SAFE_PATH.test(p))) fail('folder');
  if (join(runDir, 'harness.sock').length > 100) fail('folder');

  // 1. checkout, install, serve
  try {
    if (!git('rev-parse', 'HEAD').startsWith(req.commit)) {
      try {
        git('cat-file', '-e', `${req.commit}^{commit}`);
      } catch {
        git('fetch', '--depth=1', 'origin', req.commit);
      }
      git('checkout', '--quiet', '--detach', req.commit);
    }
  } catch {
    fail('checkout');
  }
  if (existsSync(runDir)) fail('folder');
  const app = join(root, req.dir ?? '');
  if (req.data) {
    // Built data only: an archive that changes a tracked file would test something other than the commit.
    try {
      execFileSync('tar', ['-xzf', req.data, '-C', root], { stdio: 'ignore', timeout: 600_000 });
      git('diff', '--quiet');
    } catch {
      fail('data');
    }
  }
  mkdirSync(runDir, { recursive: true });
  let url;
  if (req.page) {
    const page = join(root, req.page);
    if (!existsSync(page)) fail('serve');
    url = pathToFileURL(page).href;
  } else {
    const lock = INSTALL.find(([f]) => existsSync(join(app, f)));
    if (lock) {
      try {
        execFileSync(lock[1], lock[2], { cwd: app, stdio: 'ignore', timeout: 600_000, env: ENV });
      } catch {
        fail('install');
      }
    }
    const port = await freePort();
    const log = openSync(join(runDir, 'server.log'), 'a');
    const child = spawn('npm', ['run', 'dev', '--', '--port', String(port)], {
      cwd: app,
      detached: true,
      stdio: ['ignore', log, log],
      env: { ...ENV, PORT: String(port), BROWSER: 'none' },
    });
    child.on('error', () => {});
    child.unref();
    closeSync(log);
    url = `http://localhost:${port}/`;
    const up = await waitFor(async () => {
      try {
        return (await fetch(url, { signal: AbortSignal.timeout(2000) })).status === 200;
      } catch {
        return false;
      }
    }, serveTimeoutMs, 500);
    if (!up) fail('serve');
  }

  // 2. the run folder
  try {
    const { runId, commit, view, seed, maxActions, stuckAfter, maxMinutes, parent } = req;
    const canary = randomBytes(16).toString('hex');
    writeFileSync(join(runDir, 'config.json'), JSON.stringify({ runId, commit, url, view, seed, maxActions, stuckAfter, maxMinutes }, null, 2) + '\n');
    writeFileSync(join(runDir, 'brief.md'), Buffer.from(req.brief, 'base64').toString('utf8'));
    writeFileSync(join(runDir, 'gate.json'), JSON.stringify({ harness: harnessDir, runDir, parent, canary }, null, 2) + '\n');
    writeFileSync(join(runDir, 'canary.txt'), `canary ${canary}\n`);
    writeFileSync(join(runDir, 'gate.jsonl'), '');
  } catch {
    fail('folder');
  }

  // 3. a browser that starts; without this the tester learns it on its first look, after the gate has shut
  if (!(await probe({ cwd: root }))) fail('browser');

  // 4. the harness, detached, on the run's socket
  try {
    const log = openSync(join(runDir, 'harness.log'), 'a');
    const child = spawn(process.execPath, [join(harnessDir, 'harness.mjs'), runDir], { cwd: root, detached: true, stdio: ['ignore', log, log] });
    child.on('error', () => {});
    child.unref();
    closeSync(log);
  } catch {
    fail('harness');
  }
  if (!(await waitFor(() => existsSync(join(runDir, 'harness.sock')), 10_000))) fail('harness');

  // 5. the gate skill in the user's skills folder, where Claude Code registers its hooks
  installGate({ harnessDir, runDir, parent: req.parent, runId: req.runId, home });
  return { runDir, url };
}

/** Write ~/.claude/skills/playtest-gate/SKILL.md for a run and point ~/.playtest/current-run at it. */
function installGate({ harnessDir, runDir, parent, runId, home = homedir() }) {
  try {
    const tpl = readFileSync(join(harnessDir, '..', 'assets', 'playtest-gate', 'SKILL.md'), 'utf8');
    const body = tpl.replaceAll('{{HARNESS}}', harnessDir).replaceAll('{{RUN_DIR}}', runDir).replaceAll('{{PARENT}}', parent).replaceAll('{{RUN_ID}}', runId);
    const dir = join(home, '.claude', 'skills', 'playtest-gate');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'SKILL.md'), body);
    mkdirSync(join(home, '.playtest'), { recursive: true });
    writeFileSync(join(home, '.playtest', 'current-run'), runDir + '\n');
    if (readFileSync(join(dir, 'SKILL.md'), 'utf8') !== body) fail('gate');
  } catch (e) {
    if (e instanceof StepFailed) throw e;
    fail('gate');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    await setup(process.argv[2] ?? '');
    console.log('ready');
  } catch (e) {
    console.log(e instanceof StepFailed ? `failed: ${e.message}` : 'failed: setup');
  }
  process.exit(0);
}
