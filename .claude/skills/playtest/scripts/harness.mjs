#!/usr/bin/env node
// Playtest harness: a background service holding one browser page for a whole run. It listens on the Unix
// socket <runDir>/harness.sock and speaks JSON-RPC 2.0, one message per line (`tools/call`). The tester
// reaches it only through act.mjs. Results hold screenshot paths and a fixed set of status lines, never page
// text, URLs, titles, console or network output (J1, docs/specs/blind-playtest.md).
//   node harness.mjs <runDir>
// No npm dependencies; Playwright is loaded by driver.mjs only when a run starts.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import * as pace from './pace.mjs';

export const VIEWS = {
  desktop: { width: 1280, height: 800 },
  phone: { width: 412, height: 915 },
};

const ACTING = new Set(['click', 'tap', 'hover', 'drag', 'scroll', 'type', 'key', 'nav']);
const QUICK = [
  ['a', 300],
  ['b', 1000],
  ['c', 3000],
];

const int = { type: 'integer' };
const str = { type: 'string' };
const obj = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });

export const TOOLS = [
  { name: 'selftest', description: 'Check that the gate refused the canary read. Every other call waits for it.', inputSchema: obj({}) },
  { name: 'look', description: 'See the screen now.', inputSchema: obj({}) },
  {
    name: 'click',
    description: 'Move the mouse to (x, y) at human speed and click. Coordinates are screen pixels from the top left.',
    inputSchema: obj({ x: int, y: int, button: { type: 'string', enum: ['left', 'right'] }, count: { type: 'integer', enum: [1, 2] } }, ['x', 'y']),
  },
  { name: 'tap', description: 'Tap the touch screen at (x, y). Phone view only.', inputSchema: obj({ x: int, y: int }) },
  { name: 'hover', description: 'Move the mouse to (x, y) and rest there. Desktop view only.', inputSchema: obj({ x: int, y: int }) },
  { name: 'drag', description: 'Press at (x1, y1), move to (x2, y2) and release.', inputSchema: obj({ x1: int, y1: int, x2: int, y2: int }) },
  {
    name: 'scroll',
    description: 'Scroll with the wheel at (x, y); dx and dy are pixels, each at most 2000 either way.',
    inputSchema: obj({ x: int, y: int, dx: int, dy: int }),
  },
  { name: 'type', description: 'Type text (1-200 characters) at human speed into whatever has focus.', inputSchema: obj({ text: str }) },
  { name: 'key', description: 'Press one key, by name: Enter, Escape, Tab, Backspace, ArrowDown, and so on.', inputSchema: obj({ name: str }) },
  { name: 'nav', description: "Use the browser's back, forward or reload button.", inputSchema: obj({ action: { type: 'string', enum: ['back', 'forward', 'reload'] } }) },
  { name: 'wait', description: 'Wait 0.5-10 seconds, then see the screen.', inputSchema: obj({ seconds: { type: 'number' } }) },
  {
    name: 'note',
    description: 'Record a problem the moment you meet it.',
    inputSchema: obj({
      kind: { type: 'string', enum: ['bug', 'confusing', 'slow', 'dead-end', 'other'] },
      title: str,
      tried: str,
      expected: str,
      got: str,
      severity: { type: 'string', enum: ['high', 'medium', 'low'] },
    }),
  },
  {
    name: 'done',
    description: 'End the run with a summary and each goal\'s status.',
    inputSchema: obj({
      summary: str,
      goals: {
        type: 'array',
        items: obj({ goal: str, status: { type: 'string', enum: ['finished', 'stuck', 'gave-up'] } }),
      },
    }),
  },
];

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const isInt = (v) => Number.isInteger(v);
const isStr = (v) => typeof v === 'string' && v.length > 0;

class Refusal extends Error {}
const refuse = (text) => {
  throw new Refusal(text);
};

/** Check a call's arguments against the spec; throws a Refusal with the allowed error text. */
function validate(tool, a, view, size) {
  const coord = (...pairs) => {
    for (const [xf, yf] of pairs) {
      if (!isInt(a[xf])) refuse(`bad input: ${xf}`);
      if (!isInt(a[yf])) refuse(`bad input: ${yf}`);
    }
    for (const [xf, yf] of pairs) {
      if (a[xf] < 0 || a[xf] >= size.width || a[yf] < 0 || a[yf] >= size.height) refuse('outside the screen');
    }
  };
  switch (tool) {
    case 'look':
      return;
    case 'click':
      if (a.button !== undefined && a.button !== 'left' && a.button !== 'right') refuse('bad input: button');
      if (a.count !== undefined && a.count !== 1 && a.count !== 2) refuse('bad input: count');
      return coord(['x', 'y']);
    case 'tap':
      if (view !== 'phone') refuse('tap needs the phone view');
      return coord(['x', 'y']);
    case 'hover':
      if (view !== 'desktop') refuse('hover needs the desktop view');
      return coord(['x', 'y']);
    case 'drag':
      return coord(['x1', 'y1'], ['x2', 'y2']);
    case 'scroll':
      for (const f of ['dx', 'dy']) if (!isInt(a[f]) || Math.abs(a[f]) > 2000) refuse(`bad input: ${f}`);
      return coord(['x', 'y']);
    case 'type':
      if (typeof a.text !== 'string' || a.text.length < 1 || [...a.text].length > 200) refuse('bad input: text');
      return;
    case 'key':
      if (!isStr(a.name)) refuse('bad input: name');
      return;
    case 'nav':
      if (!['back', 'forward', 'reload'].includes(a.action)) refuse('bad input: action');
      return;
    case 'wait':
      if (typeof a.seconds !== 'number' || !(a.seconds >= 0.5 && a.seconds <= 10)) refuse('bad input: seconds');
      return;
    case 'note':
      if (!['bug', 'confusing', 'slow', 'dead-end', 'other'].includes(a.kind)) refuse('bad input: kind');
      for (const f of ['title', 'tried', 'expected', 'got']) if (!isStr(a[f])) refuse(`bad input: ${f}`);
      if (!['high', 'medium', 'low'].includes(a.severity)) refuse('bad input: severity');
      return;
    case 'done':
      if (!isStr(a.summary)) refuse('bad input: summary');
      if (!Array.isArray(a.goals) || a.goals.length === 0) refuse('bad input: goals');
      for (const g of a.goals) {
        if (!g || !isStr(g.goal) || !['finished', 'stuck', 'gave-up'].includes(g.status)) refuse('bad input: goals');
      }
      return;
  }
}

/**
 * Perform one acting tool with human pacing. Shared by the harness and replay.mjs so both send the same
 * driver calls with the same timings. `pause(ms)` waits; `cursor` is mutated to the new mouse position.
 */
export async function perform(tool, a, { driver, rng, pause, cursor }) {
  const travel = async (to) => {
    for (const p of pace.path(rng, cursor, to)) {
      await pause(p.delay);
      await driver.move(p.x, p.y);
    }
    cursor.x = to.x;
    cursor.y = to.y;
  };
  switch (tool) {
    case 'click': {
      const button = a.button ?? 'left';
      await travel({ x: a.x, y: a.y });
      for (let i = 0; i < (a.count ?? 1); i++) {
        if (i > 0) await pause(pace.doubleGap(rng));
        await driver.down(button);
        await pause(pace.clickHold(rng));
        await driver.up(button);
      }
      return;
    }
    case 'tap':
      cursor.x = a.x;
      cursor.y = a.y;
      return driver.tap(a.x, a.y, pace.tapHold(rng));
    case 'hover':
      return travel({ x: a.x, y: a.y });
    case 'drag':
      await travel({ x: a.x1, y: a.y1 });
      await driver.down('left');
      await pause(pace.clickHold(rng));
      await travel({ x: a.x2, y: a.y2 });
      await pause(pace.clickHold(rng));
      return driver.up('left');
    case 'scroll':
      await travel({ x: a.x, y: a.y });
      for (const [i, t] of pace.ticks(a.dx, a.dy).entries()) {
        if (i > 0) await pause(pace.tickGap(rng));
        await driver.wheel(t.dx, t.dy);
      }
      return;
    case 'type':
      for (const ch of a.text) {
        await pause(pace.charDelay(rng));
        await driver.typeChar(ch);
      }
      return;
    case 'key':
      return driver.press(a.name);
    case 'nav':
      return driver.nav(a.action);
  }
}

/**
 * The gate self-test (spec, Harness "Gate self-test"): passes only when gate.jsonl holds the gate's refusal
 * of the canary read and no allowed call ever carried the canary's token.
 */
export function gateSelfTest(dir) {
  try {
    const { canary } = JSON.parse(readFileSync(join(dir, 'gate.json'), 'utf8'));
    if (!isStr(canary) || canary.length < 16) return false;
    const entries = readFileSync(join(dir, 'gate.jsonl'), 'utf8').split('\n').filter(Boolean);
    let refused = false;
    for (const line of entries) {
      const e = JSON.parse(line);
      if (e.verdict === 'allow' && line.includes(canary)) return false;
      if (e.tool === 'Read' && e.verdict === 'deny' && e.canary === true) refused = true;
    }
    return refused;
  } catch {
    return false;
  }
}

/** One playtest run's state, tools and files. */
export class Run {
  constructor({ driverFactory, runDir, now, sleep }) {
    this.driverFactory = driverFactory;
    this.runDir = resolve(runDir);
    this.now = now;
    this.sleep = sleep;
    this.state = null; // set on the first call
    this.gate = 'unchecked'; // then 'ok' or 'failed'
  }

  load() {
    const dir = this.runDir;
    let config;
    try {
      config = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8'));
    } catch {
      return { error: 'bad input: config.json' };
    }
    if (!/^[\w.-]+$/.test(String(config.runId ?? '')) || !VIEWS[config.view] || !isStr(config.url) || !isInt(config.seed)) {
      return { error: 'bad input: config.json' };
    }
    if (existsSync(join(dir, 'run.json'))) return { error: 'run exists' };
    mkdirSync(join(dir, 'shots'), { recursive: true });
    const cfg = { maxActions: 60, stuckAfter: 10, maxMinutes: 30, ...config };
    return {
      config: cfg,
      dir,
      size: VIEWS[cfg.view],
      rng: pace.createRng(cfg.seed),
      cursor: { x: Math.floor(VIEWS[cfg.view].width / 2), y: Math.floor(VIEWS[cfg.view].height / 2) },
      driver: null,
      startMs: this.now(),
      endMs: null,
      actions: 0,
      shots: 0,
      notes: 0,
      unchanged: 0,
      stopped: null,
      ended: false,
      prevHash: null,
      lastShot: null,
    };
  }

  writeRun() {
    const s = this.state;
    const run = {
      config: s.config,
      start: s.startMs,
      end: s.endMs,
      stopReason: s.stopped,
      actions: s.actions,
      screenshots: s.shots,
    };
    writeFileSync(join(s.dir, 'run.json'), JSON.stringify(run, null, 2) + '\n');
  }

  async shoot(step, label) {
    const s = this.state;
    const png = await s.driver.screenshot();
    return { png, hash: sha(png), file: `shots/${step}-${label}.png` };
  }

  save(shot) {
    writeFileSync(join(this.state.dir, shot.file), shot.png);
    this.state.shots++;
    this.state.lastShot = shot.file;
  }

  /** Status lines a person could see on screen: an open browser dialog, a blocked download. */
  async extras() {
    const out = [];
    const msg = await this.state.driver.dialog();
    if (msg !== null && msg !== undefined) out.push(`browser dialog: ${msg}`);
    for (const e of await this.state.driver.drainEvents()) if (e === 'download') out.push('download blocked');
    return out;
  }

  /** Handle one tools/call; returns { content: [{ type: "text", text }], isError? }. */
  async call(tool, args = {}) {
    if (!TOOLS.some((t) => t.name === tool)) return this.text('unknown tool', true);
    if (!this.state) {
      const loaded = this.load();
      if (loaded.error) {
        this.fatal = loaded.error;
        this.state = { fatal: true };
      } else this.state = loaded;
    }
    if (this.state.fatal) return this.text(this.fatal, true);
    if (this.gate === 'failed') return this.text('stopped: gate failed', true);
    if (tool === 'selftest') {
      if (this.gate === 'ok') return this.text('gate ok');
      this.gate = gateSelfTest(this.runDir) ? 'ok' : 'failed';
      return this.gate === 'ok' ? this.text('gate ok') : this.text('stopped: gate failed', true);
    }
    if (this.gate !== 'ok') return this.text('stopped: gate not checked', true);
    const s = this.state;
    const startMs = this.now();
    const rngBefore = s.rng.state;
    const log = (extra) => {
      appendFileSync(join(s.dir, 'actions.jsonl'), JSON.stringify({ step: s.actions, tool, args, startMs, endMs: this.now(), rng: rngBefore, ...extra }) + '\n');
      this.writeRun();
    };
    try {
      if (s.ended) refuse('run ended');
      validate(tool, args, s.config.view, s.size);
      if (tool === 'note') return this.note(args, log);
      if (tool === 'done') return this.done(args, log);
      if (s.stopped) refuse(`stopped: ${s.stopped}`);
      if (s.actions >= s.config.maxActions) this.stop('action cap');
      if (this.now() - s.startMs >= s.config.maxMinutes * 60_000) this.stop('time');
      if (!s.driver) {
        s.driver = await this.driverFactory({ ...s.config, ...s.size });
        if (s.driver.missing) {
          s.driver = null;
          refuse('playwright missing: run npm i -g playwright');
        }
        const opening = await this.shoot(0, 'c');
        this.save(opening);
        s.prevHash = opening.hash;
      }
      s.actions++;
      const step = s.actions;
      if (tool === 'look' || tool === 'wait') {
        if (tool === 'wait') await this.sleep(Math.round(args.seconds * 1000));
        const shot = await this.shoot(step, 'c');
        this.save(shot);
        s.prevHash = shot.hash;
        log({ shots: [shot.file], hash: shot.hash });
        return this.result([shot], [...(await this.extras()), `step ${step} of ${s.config.maxActions}`]);
      }
      try {
        await perform(tool, args, { driver: s.driver, rng: s.rng, pause: this.sleep, cursor: s.cursor });
      } catch (e) {
        if (e && e.code === 'UNKNOWN_KEY') {
          s.actions--;
          refuse('unknown key');
        }
        throw e;
      }
      const done = this.now();
      const looks = [];
      for (const [label, at] of QUICK) {
        const wait = done + at - this.now();
        if (wait > 0) await this.sleep(wait);
        looks.push(await this.shoot(step, label));
      }
      const final = looks[2];
      const kept = [];
      for (const early of looks.slice(0, 2)) {
        if (early.hash !== final.hash && early.hash !== s.prevHash && !kept.some((k) => k.hash === early.hash)) kept.push(early);
      }
      kept.push(final);
      for (const k of kept) this.save(k);
      const status = [];
      if (ACTING.has(tool)) {
        s.unchanged = final.hash === s.prevHash ? s.unchanged + 1 : 0;
        if (s.unchanged >= s.config.stuckAfter) {
          s.stopped = 'no change';
          s.endMs = this.now();
          status.push('stopped: no change');
        }
      }
      s.prevHash = final.hash;
      log({ shots: kept.map((k) => k.file), hash: final.hash });
      return this.result(kept, [...(await this.extras()), `step ${step} of ${s.config.maxActions}`, ...status]);
    } catch (e) {
      if (!(e instanceof Refusal)) throw e;
      log({ refused: e.message });
      return this.text(e.message, true);
    }
  }

  stop(reason) {
    this.state.stopped = reason;
    this.state.endMs = this.now();
    refuse(`stopped: ${reason}`);
  }

  note(a, log) {
    const s = this.state;
    s.notes++;
    const id = `F${s.notes}`;
    const { kind, title, tried, expected, got, severity } = a;
    appendFileSync(join(s.dir, 'findings.jsonl'), JSON.stringify({ id, step: s.actions, kind, title, tried, expected, got, severity, shot: s.lastShot }) + '\n');
    log({ noted: id });
    return this.text(`noted ${id}`);
  }

  async done(a, log) {
    const s = this.state;
    s.ended = true;
    s.endMs ??= this.now();
    writeFileSync(join(s.dir, 'done.json'), JSON.stringify({ summary: a.summary, goals: a.goals.map(({ goal, status }) => ({ goal, status })) }, null, 2) + '\n');
    log({});
    if (s.driver) await s.driver.close();
    s.driver = null;
    return this.text('run ended');
  }

  text(t, isError = false) {
    return { content: [{ type: 'text', text: t }], ...(isError ? { isError: true } : {}) };
  }

  /** Screenshots go back as absolute paths under this run's shots/, never as data or page text. */
  result(shots, lines) {
    return {
      content: [...shots.map((sh) => join(this.runDir, sh.file)), ...lines].map((text) => ({ type: 'text', text })),
    };
  }

  async close() {
    if (this.state?.driver) await this.state.driver.close();
  }
}

/** A JSON-RPC handler over one Run: `handle(message, send)`. Calls run one at a time, in arrival order. */
function handler(run) {
  return async (m, send) => {
    if (m.id === undefined || m.id === null) return; // notifications
    const reply = (result) => send({ jsonrpc: '2.0', id: m.id, result });
    if (m.method === 'initialize') {
      return reply({
        protocolVersion: m.params?.protocolVersion ?? '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'playtest', version: '1' },
      });
    }
    if (m.method === 'ping') return reply({});
    if (m.method === 'tools/list') return reply({ tools: TOOLS });
    if (m.method === 'tools/call') {
      try {
        return reply(await run.call(m.params?.name, m.params?.arguments ?? {}));
      } catch {
        // Never pass an exception's text on: it may quote the page.
        return reply({ content: [{ type: 'text', text: 'bad input: call' }], isError: true });
      }
    }
    send({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'method not found' } });
  };
}

/** Read JSON-RPC lines from `input`, queue them on `queue.p`, and write replies to `output`. */
function serveStream(input, output, handle, queue) {
  const send = (m) => output.write(JSON.stringify(m) + '\n');
  const rl = createInterface({ input });
  rl.on('line', (line) => {
    let m;
    try {
      m = JSON.parse(line);
    } catch {
      return send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } });
    }
    queue.p = queue.p.then(() => handle(m, send)).catch(() => {});
  });
  return rl;
}

const realSleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Serve one run on a stream pair. Tests use this with a fake driver, clock and sleep.
 * @returns {Promise<void>} resolves when the input closes.
 */
export function startServer({ driverFactory, runDir, input = process.stdin, output = process.stdout, now = Date.now, sleep = realSleep }) {
  const run = new Run({ driverFactory, runDir, now, sleep });
  const queue = { p: Promise.resolve() };
  const rl = serveStream(input, output, handler(run), queue);
  return new Promise((done) => rl.on('close', () => queue.p.then(() => run.close()).then(done)));
}

/**
 * Serve one run on the Unix socket <runDir>/harness.sock; each act.mjs call is one connection. All
 * connections share the run and one call queue. The service ends after `done`, or when the gate self-test
 * fails (the run is refused).
 * @returns {Promise<import('node:net').Server>} once listening.
 */
export function serveSocket({ driverFactory, runDir, now = Date.now, sleep = realSleep, onEnd = () => {} }) {
  const run = new Run({ driverFactory, runDir, now, sleep });
  const handle = handler(run);
  const queue = { p: Promise.resolve() };
  const sock = join(run.runDir, 'harness.sock');
  rmSync(sock, { force: true });
  const server = createServer((conn) => {
    conn.on('error', () => {});
    serveStream(conn, conn, async (m, send) => {
      await handle(m, send);
      if (run.state?.ended || run.gate === 'failed') {
        await run.close();
        server.close();
        onEnd();
      }
    }, queue);
  });
  return new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(sock, () => ok(server));
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const runDir = process.argv[2];
  if (!runDir) {
    console.error('usage: node harness.mjs <runDir>');
    process.exit(2);
  }
  const { createDriver } = await import('./driver.mjs');
  await serveSocket({ driverFactory: createDriver, runDir, onEnd: () => setTimeout(() => process.exit(0), 100) });
}
