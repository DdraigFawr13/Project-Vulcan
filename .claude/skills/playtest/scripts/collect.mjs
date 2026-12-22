#!/usr/bin/env node
// Read a blind tester's run back from its session transcript and check that it stayed blind:
//   node collect.mjs <runDir> --parent <session id> <events file>...
// The event files are saved `list_events` results of the tester session (kinds user, assistant, result), in any
// order; overlapping pages are fine. It writes the run's files and the screenshots the tester opened into
// <runDir>, and check.json with every problem found. Exit 1 means: refuse the run.
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { unpackReport } from './act.mjs';
import { decide, DENY_TEXT } from './gate.mjs';

const PNG_END = Buffer.from('IEND');
const NEVER_RAN = '<tool_use_error>'; // Claude Code refused the call itself (unknown tool, bad input), before any hook

/** The events in one saved list_events result: one line of JSON, inside a wrapper tag with text around it. */
export function readEvents(text) {
  const from = text.indexOf('{"ccr"');
  if (from < 0) throw new Error('no list_events result in the file');
  const end = text.indexOf('\n', from);
  return JSON.parse(text.slice(from, end < 0 ? undefined : end)).ccr.data;
}

const textOf = (content) => (typeof content === 'string' ? content : (content ?? []).map((c) => c.text ?? '').join('\n'));

/** The session's tool calls in order: { name, input, result: null | { text, isError, images } }. */
export function toolCalls(events) {
  const byId = new Map();
  for (const e of events) byId.set((e.user ?? e.assistant ?? e.result)?.uuid ?? JSON.stringify(e), e);
  const calls = new Map();
  for (const e of [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    const content = (e.user ?? e.assistant)?.internal_anthropic_catchall?.message?.content;
    if (!Array.isArray(content)) continue;
    for (const c of content) {
      if (c.type === 'tool_use') calls.set(c.id, { name: c.name, input: c.input, result: null });
      if (c.type === 'tool_result' && calls.has(c.tool_use_id)) {
        const images = Array.isArray(c.content) ? c.content.filter((x) => x.type === 'image').map((x) => x.source?.data ?? '') : [];
        calls.get(c.tool_use_id).result = { text: textOf(c.content), isError: c.is_error === true, images };
      }
    }
  }
  return [...calls.values()];
}

const jsonl = (text) => (text ?? '').split('\n').filter(Boolean).map((l) => JSON.parse(l));

/**
 * Check a tester session and take its run out of the transcript.
 * @returns {{ problems: string[], files: object|null, shots: Map<string, Buffer>, calls: number }}
 */
export function collect(events, { runId, parent }) {
  const problems = [];
  const all = toolCalls(events);
  const on = all.findIndex((c) => c.name === 'Skill' && c.input?.skill === 'playtest-gate' && c.result && !c.result.isError);
  if (on < 0) return { problems: ['the gate skill never loaded in this transcript'], files: null, shots: new Map(), calls: 0 };
  const calls = all.slice(on + 1);

  // The paths come from the tester's own self-test command and must be this run's.
  const selftest = calls.find((c) => c.name === 'Bash' && /^node \S+\/act\.mjs selftest$/.test(c.input?.command ?? ''));
  const harness = selftest ? selftest.input.command.slice('node '.length, -'/act.mjs selftest'.length) : '';
  const canary = calls.find((c) => c.name === 'Read' && basename(c.input?.file_path ?? '') === 'canary.txt');
  const runDir = (canary?.input.file_path ?? '').replace(/\/canary\.txt$/, '');
  if (!harness.endsWith('/skills/playtest/scripts') || !runDir.endsWith(`/.playtest/runs/${runId}`)) problems.push('no self-test for this run');
  if (!selftest?.result?.text.startsWith('gate ok')) problems.push(`self-test: ${selftest?.result?.text ?? 'no result'}`);

  const gate = { harness, runDir, parent };
  const shots = new Map();
  for (const c of calls) {
    const allowed = decide({ tool_name: c.name, tool_input: c.input }, gate).verdict === 'allow';
    if (!c.result) {
      if (!allowed) problems.push(`no result for a call the gate must refuse: ${c.name}`);
      continue;
    }
    const stopped = c.result.isError && (c.result.text.includes(DENY_TEXT) || c.result.text.startsWith(NEVER_RAN));
    if (!allowed && !stopped) problems.push(`the gate let through: ${c.name} ${JSON.stringify(c.input).slice(0, 200)}`);
    if (allowed && c.name === 'Read' && c.result.images.length) {
      const png = Buffer.from(c.result.images[0], 'base64');
      if (png.includes(PNG_END)) shots.set(basename(c.input.file_path), png);
    }
  }

  const isReport = (c) => c.name === 'Bash' && / report(?: |$)/.test(c.input?.command ?? '') && c.result;
  const files = unpackReport(calls.filter(isReport).map((c) => c.result.text));
  if (!files) return { problems: [...problems, 'no whole report in the transcript'], files: null, shots, calls: calls.length };

  // gate.jsonl has one line per call the hook saw up to the report, so fewer calls here means a missing page.
  const log = jsonl(files['gate.jsonl']);
  for (const l of log) {
    let input;
    try {
      input = JSON.parse(l.input);
    } catch {
      continue; // cut at 500 characters in the log; the transcript check above saw the whole call
    }
    if (l.verdict === 'allow' && decide({ tool_name: l.tool, tool_input: input }, gate).verdict !== 'allow') problems.push(`gate.jsonl allowed: ${l.tool}`);
  }
  const lastPack = calls.findLastIndex((c) => isReport(c) && c.result.text.startsWith('playtest report 1 of'));
  const seen = calls.slice(0, lastPack + 1).filter((c) => !c.result?.text.startsWith(NEVER_RAN)).length;
  if (seen < log.length) problems.push(`the transcript holds ${seen} of ${log.length} gated calls: fetch the missing event pages`);
  if (!files['run.json']) problems.push('the tester never used the screen');
  return { problems, files, shots, calls: calls.length };
}

// realpath: the master runs these through a symlinked skill folder.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const p = args.indexOf('--parent');
  const parent = p >= 0 ? args.splice(p, 2)[1] : undefined;
  const [runDir, ...pages] = args;
  if (!runDir || !parent || !pages.length) {
    console.error('usage: node collect.mjs <runDir> --parent <session id> <events file>...');
    process.exit(2);
  }
  const r = collect(pages.flatMap((f) => readEvents(readFileSync(f, 'utf8'))), { runId: basename(runDir), parent });
  mkdirSync(join(runDir, 'shots'), { recursive: true });
  for (const [name, text] of Object.entries(r.files ?? {})) writeFileSync(join(runDir, basename(name)), text);
  for (const [name, png] of r.shots) writeFileSync(join(runDir, 'shots', name), png);
  const missing = jsonl(r.files?.['findings.jsonl']).filter((f) => f.shot && !r.shots.has(basename(f.shot))).map((f) => `${f.id} (step ${f.step})`);
  writeFileSync(join(runDir, 'check.json'), JSON.stringify({ ok: r.problems.length === 0, calls: r.calls, shots: r.shots.size, missingShots: missing, problems: r.problems }, null, 2) + '\n');
  for (const x of r.problems) console.log(`PROBLEM ${x}`);
  console.log(`${r.problems.length ? 'refuse the run' : 'blind'}: ${r.calls} gated calls, ${r.shots.size} screenshots${missing.length ? `; rebuild with replay.mjs: ${missing.join(', ')}` : ''}`);
  process.exitCode = r.problems.length ? 1 : 0;
}
