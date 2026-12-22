#!/usr/bin/env node
// The blind tester's only command (docs/specs/blind-playtest.md, Harness):
//   node act.mjs <tool> ['<json args>']
// It sends one call to the run's harness socket and prints the result's lines: screenshot paths and status
// lines, nothing else. Two tools are answered here without the harness: `brief` prints the run's brief.md
// and `report ['{"part":n}']` prints the run's files packed into parts, which collect.mjs reads back from the
// tester session's transcript (a long run's files are too big for one Bash result or one message).
// The run folder comes from PLAYTEST_RUN_DIR, else from ~/.playtest/current-run (written by tester-setup.mjs).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

export function runDirFrom(env = process.env, home = homedir()) {
  if (env.PLAYTEST_RUN_DIR) return env.PLAYTEST_RUN_DIR;
  try {
    return readFileSync(join(home, '.playtest', 'current-run'), 'utf8').trim() || null;
  } catch {
    return null;
  }
}

const REPORT_FILES = ['config.json', 'run.json', 'done.json', 'brief.md', 'findings.jsonl', 'actions.jsonl', 'gate.jsonl'];
const PART_CHARS = 20_000; // under Claude Code's 30,000-character Bash output limit
const digest = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);

/**
 * One part of the run's files as `[header, data]`: `playtest report <i> of <n> <sha>` and base64 text.
 * Part 1 packs the files; later parts read that pack, so all parts belong together. Null for a bad part.
 */
export function report(runDir, part = 1) {
  const packed = join(runDir, 'report.b64');
  if (part === 1) {
    const files = {};
    for (const f of REPORT_FILES) if (existsSync(join(runDir, f))) files[f] = readFileSync(join(runDir, f), 'utf8');
    writeFileSync(packed, gzipSync(JSON.stringify(files)).toString('base64'));
  }
  if (!Number.isInteger(part) || part < 1 || !existsSync(packed)) return null;
  const text = readFileSync(packed, 'utf8');
  const count = Math.ceil(text.length / PART_CHARS);
  if (part > count) return null;
  return [`playtest report ${part} of ${count} ${digest(text)}`, text.slice((part - 1) * PART_CHARS, part * PART_CHARS)];
}

/** The files from printed report parts (any order, any extra text), or null when no pack is whole. */
export function unpackReport(texts) {
  const packs = new Map();
  for (const t of texts) {
    const m = /playtest report (\d+) of (\d+) ([0-9a-f]{16})\n([A-Za-z0-9+/=]+)/.exec(t);
    if (!m) continue;
    const pack = packs.get(m[3]) ?? { count: Number(m[2]), parts: [] };
    pack.parts[Number(m[1]) - 1] = m[4];
    packs.set(m[3], pack);
  }
  for (const [sha, { count, parts }] of [...packs].reverse()) {
    const text = parts.join('');
    if (parts.length === count && digest(text) === sha) return JSON.parse(gunzipSync(Buffer.from(text, 'base64')).toString('utf8'));
  }
  return null;
}

/** Send one tools/call to the socket; resolves to the result's text lines, or null when nothing answers. */
export function callHarness(runDir, name, args) {
  return new Promise((resolve) => {
    const sock = connect(join(runDir, 'harness.sock'));
    let buf = '';
    let settled = false;
    const finish = (v) => {
      if (settled) return;
      settled = true;
      sock.destroy();
      resolve(v);
    };
    sock.on('error', () => finish(null));
    sock.on('connect', () => sock.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) + '\n'));
    sock.on('data', (d) => {
      buf += d;
      const i = buf.indexOf('\n');
      if (i < 0) return;
      try {
        const m = JSON.parse(buf.slice(0, i));
        finish(m.result ? m.result.content.map((c) => c.text) : ['bad input: call']);
      } catch {
        finish(['bad input: call']);
      }
    });
    sock.on('close', () => finish(null));
  });
}

/** @returns {Promise<{ lines: string[], code: number }>} */
export async function act(argv, { env = process.env, home = homedir() } = {}) {
  const [tool, json, ...extra] = argv;
  const runDir = runDirFrom(env, home);
  if (!runDir) return { lines: ['harness not running'], code: 1 };
  if (!tool || extra.length) return { lines: ['bad input: args'], code: 0 };
  if (tool === 'brief') {
    try {
      return { lines: [readFileSync(join(runDir, 'brief.md'), 'utf8').trimEnd()], code: 0 };
    } catch {
      return { lines: ['harness not running'], code: 1 };
    }
  }
  let args = {};
  if (json !== undefined) {
    try {
      args = JSON.parse(json);
    } catch {
      return { lines: ['bad input: args'], code: 0 };
    }
    if (!args || typeof args !== 'object' || Array.isArray(args)) return { lines: ['bad input: args'], code: 0 };
  }
  if (tool === 'report') return { lines: report(runDir, args.part) ?? ['bad input: part'], code: 0 };
  const lines = await callHarness(runDir, tool, args);
  return lines ? { lines, code: 0 } : { lines: ['harness not running'], code: 1 };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { lines, code } = await act(process.argv.slice(2));
  process.stdout.write(lines.join('\n') + '\n');
  process.exitCode = code;
}
