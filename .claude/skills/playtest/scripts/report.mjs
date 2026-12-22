#!/usr/bin/env node
// Fill assets/report.md from a collected run and build its screenshot page:
//   node report.mjs <runDir> --out docs/playtest/<runId>/report.md [--cost <usd>] [--tokens <n>] [--triage-cost <usd>]
// With a triage.json that passed triage.mjs it fills the verdict sections and copies the repro files beside the report.
// It writes the measured parts and leaves <...> for the lines that need judgement. The page is one file,
// <runDir>/page/index.html, with one screenshot per note inside it, so it can be published or sent as it is.
import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const UNTRIAGED = 'n/a: this run was not triaged.';
const SEVERITY = ['high', 'medium', 'low'];
const STATUS = ['stuck', 'gave-up', 'finished']; // trouble first: testers are too cooperative

const oneLine = (s) => String(s).replace(/\s+/g, ' ').trim();
const md = (s) => oneLine(s).replace(/[\\|<>*_`[\]]/g, '\\$&');
const evidenceMd = (s) => oneLine(s).replace(/[\\|<>*_[\]]/g, '\\$&').replace(/`[^`]*`/g, (c) => c.replace(/\\(.)/g, '$1')); // keeps `path:line` code spans
const html = (s) => oneLine(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** A run folder's files, after collect.mjs. */
export function loadRun(runDir) {
  const text = (f) => (existsSync(join(runDir, f)) ? readFileSync(join(runDir, f), 'utf8') : null);
  const json = (f) => JSON.parse(text(f) ?? 'null');
  const lines = (f) => (text(f) ?? '').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const run = json('run.json');
  const check = json('check.json');
  if (!run || !check) throw new Error('run collect.mjs first');
  const findings = lines('findings.jsonl').sort((a, b) => SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity));
  const triage = json('triage.json');
  if (triage && !json('triage-check.json')?.ok) throw new Error('triage.json has not passed triage.mjs');
  return { run, check, findings, triage, done: json('done.json'), actions: lines('actions.jsonl') };
}

function urlKind(url) {
  const u = new URL(url);
  if (u.protocol === 'file:') return 'static page';
  return ['localhost', '127.0.0.1'].includes(u.hostname) ? 'dev server' : `preview host ${u.hostname}`;
}

const VERDICT = { bug: 'bug', 'pain-point': 'pain point', 'by-design': 'by design', 'not-reproduced': 'not reproduced' };
const verdictOf = (t) => (!t ? 'unconfirmed' : t.seenOnce ? 'pain point, seen once' : VERDICT[t.verdict]);
const byNote = (triage) => new Map((triage ?? []).map((t) => [t.id, t]));

/** A note counts as confirmed when it is a bug, or a pain point that is not marked seen once. */
export const isConfirmed = (t) => t.verdict === 'bug' || (t.verdict === 'pain-point' && !t.seenOnce);

/** The report's verdict sections. */
function verdictSections(findings, triage) {
  if (!triage) {
    return { status: 'Every note is unconfirmed: this run was not triaged.', BUGS: UNTRIAGED, PAIN_POINTS: UNTRIAGED, DROPPED: UNTRIAGED, share: 'n/a until triage' };
  }
  const of = byNote(triage);
  const list = (keep, extra = () => '') => {
    const rows = findings.filter((f) => keep(of.get(f.id))).map((f) => `- **${f.id} ${md(f.title)}** (${f.severity}${extra(of.get(f.id))}): ${evidenceMd(of.get(f.id).evidence)}`);
    return rows.length ? rows.join('\n') : 'None.';
  };
  const is = (verdict) => (t) => t.verdict === verdict;
  const confirmed = triage.filter(isConfirmed).length;
  return {
    status: `${confirmed} of ${findings.length} notes confirmed by triage. The words below are the tester's own.`,
    BUGS: list(is('bug'), (t) => `, [${basename(t.repro)}](repro/${basename(t.repro)})`),
    PAIN_POINTS: `Confirmed:\n\n${list((t) => is('pain-point')(t) && !t.seenOnce, (t) => `, ${t.flags.join(', ')}`)}\n\nSeen once:\n\n${list((t) => is('pain-point')(t) && t.seenOnce)}`,
    DROPPED: `By design:\n\n${list(is('by-design'))}\n\nNot reproduced: ${triage.filter(is('not-reproduced')).length}\n\n${list(is('not-reproduced'))}`,
    share: `${confirmed} of ${findings.length}${findings.length ? ` (${Math.round((100 * confirmed) / findings.length)}%)` : ''}`,
  };
}

export function fillReport(template, { run, check, findings, triage, done, actions }, { cost, tokens, triageCost } = {}) {
  const verdicts = verdictSections(findings, triage);
  const of = byNote(triage);
  const { config } = run;
  const goals = [...(done?.goals ?? [])].sort((a, b) => STATUS.indexOf(a.status) - STATUS.indexOf(b.status));
  const minutes = run.end ? ((run.end - run.start) / 60_000).toFixed(1) : null;
  const refused = actions.filter((a) => a.refused).length;
  const values = {
    RUN_ID: config.runId,
    COMMIT: config.commit ?? 'unknown',
    URL_KIND: urlKind(config.url),
    VIEW: config.view === 'phone' ? 'phone (412×915, not a real phone)' : 'desktop (1280×800)',
    BLIND: check.ok ? `yes. The gate's self-test passed and the transcript check found nothing past the screen in ${check.calls} calls.` : `NO, run refused: ${check.problems.map(md).join('; ')}`,
    GOALS: goals.length ? goals.map((g) => `- **${g.status}:** ${md(g.goal)}`).join('\n') : `None reported (the run ended with: ${run.stopReason ?? 'no result'}).`,
    SUMMARY: done ? md(done.summary) : 'none.',
    NOTES_STATUS: verdicts.status,
    NOTES: findings.length
      ? findings.map((f) => `### ${f.id} ${md(f.title)}\n\n- **${verdictOf(of.get(f.id))}**; ${f.kind}, ${f.severity}, step ${f.step}, \`${f.shot}\`\n- **Tried:** ${md(f.tried)}\n- **Expected:** ${md(f.expected)}\n- **Got:** ${md(f.got)}`).join('\n\n')
      : 'None.',
    BUGS: verdicts.BUGS,
    PAIN_POINTS: verdicts.PAIN_POINTS,
    DROPPED: verdicts.DROPPED,
    MEASURES: [
      `- Actions: ${run.actions} of ${config.maxActions}; refused by the harness: ${refused}`,
      `- Screenshots: ${run.screenshots} taken, ${check.shots} opened by the tester`,
      `- Time: ${minutes === null ? 'n/a (the run never ended)' : `${minutes} minutes`}${run.stopReason ? `; stopped by: ${run.stopReason}` : ''}`,
      `- Tokens: ${tokens ? `${Number(tokens).toLocaleString('en-US')}, measured` : '<not reported>'}`,
      `- Cost: ${cost ? `$${Number(cost).toFixed(2)}, the tester session's own figure at list price` : '<estimate, labelled>'}`,
      `- Triage cost: ${triageCost ? `$${Number(triageCost).toFixed(2)}, at list price` : triage ? '<estimate, labelled>' : 'n/a'}`,
      `- Notes: ${findings.length}. Confirmed share: ${verdicts.share}`,
    ].join('\n'),
  };
  return template.replace(/\{\{(\w+)\}\}/g, (_, k) => values[k]);
}

/** The screenshot page: one image per note, captioned with its title and verdict. `shot(file)` gives a PNG or null. */
export function buildPage({ run, findings, triage }, shot = () => null) {
  const of = byNote(triage);
  const cards = findings.map((f) => {
    const png = shot(f.shot);
    const img = png ? `<img src="data:image/png;base64,${png.toString('base64')}" alt="The screen at step ${html(f.step)}">` : '<p>No screenshot.</p>';
    return `<figure><figcaption><b>${html(f.id)} ${html(f.title)}</b><span>${html(f.severity)} · noted as ${html(f.kind)} · verdict: ${verdictOf(of.get(f.id))}</span><span>${html(f.got)}</span></figcaption>${img}</figure>`;
  });
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Playtest ${html(run.config.runId)}</title>
<style>
:root { color-scheme: light dark; }
:root[data-theme=light] { color-scheme: light; }
:root[data-theme=dark] { color-scheme: dark; }
body { margin: 0 auto; max-width: 60rem; padding: 16px; font: 16px/1.5 system-ui, sans-serif; }
figure { margin: 0 0 40px; }
figcaption { display: grid; gap: 4px; margin-bottom: 8px; }
img { max-width: 100%; height: auto; border: 1px solid #8888; }
</style>
</head>
<body>
<h1>Playtest ${html(run.config.runId)}</h1>
<p>${findings.length} notes from a tester who saw only the screen. ${triage ? `${triage.filter(isConfirmed).length} confirmed.` : 'None is confirmed yet.'}</p>
${cards.join('\n')}
</body>
</html>
`;
}

// realpath: the master runs these through a symlinked skill folder.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const [runDir, ...rest] = process.argv.slice(2);
  const opt = (name) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined);
  const out = opt('--out');
  if (!runDir || !out) {
    console.error('usage: node report.mjs <runDir> --out <report.md> [--cost <usd>] [--tokens <n>] [--triage-cost <usd>]');
    process.exit(2);
  }
  const data = loadRun(runDir);
  const template = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'report.md'), 'utf8');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, fillReport(template, data, { cost: opt('--cost'), tokens: opt('--tokens'), triageCost: opt('--triage-cost') }));
  for (const file of new Set((data.triage ?? []).flatMap((t) => t.repro ?? []))) {
    mkdirSync(join(dirname(out), 'repro'), { recursive: true });
    copyFileSync(join(runDir, file), join(dirname(out), 'repro', basename(file)));
  }
  mkdirSync(join(runDir, 'page'), { recursive: true });
  const missing = [];
  const shot = (file) => {
    const path = join(runDir, 'shots', basename(file ?? ''));
    if (file && existsSync(path)) return readFileSync(path);
    missing.push(file);
    return null;
  };
  writeFileSync(join(runDir, 'page', 'index.html'), buildPage(data, shot));
  console.log(`wrote ${out} and ${join(runDir, 'page', 'index.html')}${missing.length ? `; no screenshot for: ${missing.join(', ')}` : ''}`);
}
