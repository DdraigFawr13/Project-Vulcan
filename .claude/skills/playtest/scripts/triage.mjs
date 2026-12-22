#!/usr/bin/env node
// Check a triage before anyone relies on it:
//   node triage.mjs <runDir> [--url <url>]     from the project's root, with the app served
// It checks triage.json against the run's notes, looks up every `path:line` the evidence cites, and runs each
// repro, which must fail on an assertion: a repro that dies on a missing browser proves nothing.
// It writes <runDir>/triage-check.json. Exit 1 means: don't use the verdicts.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const VERDICTS = ['bug', 'pain-point', 'by-design', 'not-reproduced'];
/** What confirms a pain point: the run shows it cost the tester something, or it was hit more than once. */
export const FLAGS = ['repeat', 'backtrack', 'dead-end', 'misread'];
const REPRO = /^repro\/F\d+\.repro\.mjs$/;

/** Problems with the cited `path:line` references in one evidence text. */
function citationProblems(evidence, repo) {
  const cited = [...evidence.matchAll(/`([^`\n]+):(\d+)(?:-(\d+))?`/g)];
  if (!cited.length) return ['cites no `path:line`'];
  return cited.flatMap(([, path, from, to]) => {
    const file = resolve(repo, path);
    if (!existsSync(file) || !statSync(file).isFile()) return [`cites a missing file: ${path}`];
    const count = readFileSync(file, 'utf8').split('\n').length;
    const last = Number(to ?? from);
    return Number(from) < 1 || last < Number(from) || last > count ? [`cites a missing line: ${path}:${last} of ${count}`] : [];
  });
}

/** Every problem in a triage, except whether the repros fail (runRepro). */
export function checkTriage(triage, noteIds, { runDir, repo }) {
  if (!Array.isArray(triage)) return ['triage.json is not a list'];
  const problems = [];
  for (const id of noteIds) {
    const n = triage.filter((t) => t?.id === id).length;
    if (n !== 1) problems.push(`${id}: ${n} verdicts, needs 1`);
  }
  for (const t of triage) {
    const bad = (text) => problems.push(`${t?.id}: ${text}`);
    if (!noteIds.includes(t?.id)) {
      bad('no such note');
      continue;
    }
    if (!VERDICTS.includes(t.verdict)) bad(`unknown verdict ${t.verdict}`);
    if (typeof t.evidence !== 'string') bad('no evidence');
    else citationProblems(t.evidence, repo).forEach(bad);
    if (t.verdict === 'bug') {
      if (!REPRO.test(t.repro ?? '')) bad('a bug needs repro/<F#>.repro.mjs');
      else if (!existsSync(join(runDir, t.repro))) bad(`missing ${t.repro}`);
    } else if (t.repro !== undefined) bad('only a bug has a repro');
    if (t.verdict === 'pain-point') {
      const flags = Array.isArray(t.flags) ? t.flags : null;
      if (!flags || flags.some((f) => !FLAGS.includes(f))) bad(`flags must be a list of ${FLAGS.join(', ')}`);
      else if (t.seenOnce !== (flags.length === 0)) bad('seenOnce must be true without flags and false with one');
    } else if (t.seenOnce !== undefined || t.flags !== undefined) bad('only a pain point has seenOnce and flags');
  }
  return problems;
}

/** Run one repro. Returns null when it fails on an assertion, as it must, or else what went wrong. */
export function runRepro(file, { url, cwd } = {}) {
  const env = { ...process.env, ...(url ? { PLAYTEST_URL: url } : {}) };
  delete env.NODE_TEST_CONTEXT; // set inside node --test, where a nested run would report to the outer one
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', resolve(file)], { cwd, env, encoding: 'utf8', timeout: 120_000 });
  if (r.status === 0) return 'the repro passes, so it shows no bug';
  if (r.status === 1 && r.stdout.includes('ERR_ASSERTION')) return null;
  const error = /^\s*error: (.*)$/m.exec(r.stdout ?? '')?.[1] ?? r.error?.message ?? `exit ${r.status}`;
  return `the repro failed on something other than an assertion: ${error}`;
}

// realpath: the master runs these through a symlinked skill folder.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const u = args.indexOf('--url');
  const url = u >= 0 ? args.splice(u, 2)[1] : undefined;
  const [runDir] = args;
  if (!runDir) {
    console.error('usage: node triage.mjs <runDir> [--url <url>]');
    process.exit(2);
  }
  const read = (f) => readFileSync(join(runDir, f), 'utf8');
  const noteIds = read('findings.jsonl').split('\n').filter(Boolean).map((l) => JSON.parse(l).id);
  const problems = [];
  let triage = [];
  try {
    triage = JSON.parse(read('triage.json'));
    problems.push(...checkTriage(triage, noteIds, { runDir, repo: process.cwd() }));
  } catch (e) {
    problems.push(`triage.json: ${e.message}`);
  }
  if (!problems.length) {
    for (const file of new Set(triage.flatMap((t) => t.repro ?? []))) {
      const wrong = runRepro(join(runDir, file), { url });
      console.log(`${file}: ${wrong ?? 'fails on its assertion, as it must'}`);
      if (wrong) problems.push(`${file}: ${wrong}`);
    }
  }
  writeFileSync(join(runDir, 'triage-check.json'), JSON.stringify({ ok: problems.length === 0, problems }, null, 2) + '\n');
  for (const x of problems) console.log(`PROBLEM ${x}`);
  console.log(problems.length ? "don't use the verdicts" : `triage ok: ${VERDICTS.map((v) => `${triage.filter((t) => t.verdict === v).length} ${v}`).join(', ')}`);
  process.exitCode = problems.length ? 1 : 0;
}
