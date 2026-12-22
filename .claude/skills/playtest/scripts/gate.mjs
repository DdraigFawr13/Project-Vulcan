#!/usr/bin/env node
// The playtest gate: a PreToolUse hook (matcher "*") on the blind tester's whole session.
//   node gate.mjs <runDir>        (hook input JSON on stdin)
// It allows exactly the calls J1 lists (docs/specs/blind-playtest.md) and refuses everything else with
// exit 2 and "playtest gate: only the screen". Every call is logged to <runDir>/gate.jsonl. An unreadable
// input or gate.json refuses. There is no off switch.
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DENY_TEXT = 'playtest gate: only the screen';
const THREAD_TOOLS = new Set(['mcp__hearthbot__post_message', 'mcp__hearthbot__update_progress_checklist', 'mcp__hearthbot__no_reply_needed']);
const SEND = 'mcp__claude-code-remote__send_message';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const keysWithin = (o, allowed) => o && typeof o === 'object' && Object.keys(o).every((k) => allowed.includes(k));
const SAFE_PATH = /^\/[\w./-]+$/;

/**
 * Decide one hook call.
 * @param {{tool_name:string, tool_input:object}} input the hook's stdin
 * @param {{harness:string, runDir:string, parent:string, canary:string}} gate the run's gate.json
 * @returns {{ verdict: 'allow'|'deny', canary?: true }}
 */
export function decide(input, gate) {
  const deny = { verdict: 'deny' };
  if (!input || typeof input !== 'object' || typeof input.tool_name !== 'string') return deny;
  if (!gate || ![gate.harness, gate.runDir].every((p) => typeof p === 'string' && SAFE_PATH.test(p) && !p.includes('..'))) return deny;
  const tool = input.tool_name;
  const a = input.tool_input ?? {};
  if (tool === 'Bash') {
    if (!keysWithin(a, ['command', 'description', 'timeout'])) return deny;
    const cmd = typeof a.command === 'string' ? a.command : '';
    const re = new RegExp(`^node ${esc(gate.harness)}/act\\.mjs [a-z]+(?: '[^'\\n\\r]*')?$`);
    return re.test(cmd) ? { verdict: 'allow' } : deny;
  }
  if (tool === 'Read') {
    const p = typeof a.file_path === 'string' ? a.file_path : '';
    if (p.includes('canary')) return { verdict: 'deny', canary: true };
    if (!keysWithin(a, ['file_path', 'offset', 'limit'])) return deny;
    if (p.includes('..')) return deny;
    const re = new RegExp(`^${esc(gate.runDir)}/shots/\\d+-[abc]\\.png$`);
    return re.test(p) ? { verdict: 'allow' } : deny;
  }
  if (tool === SEND) {
    if (!keysWithin(a, ['message', 'session_id', 'priority'])) return deny;
    return typeof gate.parent === 'string' && gate.parent.length > 0 && a.session_id === gate.parent ? { verdict: 'allow' } : deny;
  }
  if (THREAD_TOOLS.has(tool)) return a.attached_outputs === undefined ? { verdict: 'allow' } : deny;
  return deny;
}

/** Run the hook: returns the exit code (0 allow, 2 refuse) after logging the call. */
export function runGate(runDir, stdinText, now = () => new Date().toISOString()) {
  // A missing or relative run folder refuses without writing anywhere (a log in the working folder would land in a repo).
  if (typeof runDir !== 'string' || !SAFE_PATH.test(runDir) || runDir.includes('..')) return 2;
  let input = null;
  let gate = null;
  try {
    input = JSON.parse(stdinText);
  } catch {
    // refused below
  }
  try {
    gate = JSON.parse(readFileSync(join(runDir, 'gate.json'), 'utf8'));
  } catch {
    // refused below
  }
  const d = gate ? decide(input, gate) : { verdict: 'deny' };
  const line = { t: now(), tool: input?.tool_name ?? null, verdict: d.verdict, ...(d.canary ? { canary: true } : {}), input: JSON.stringify(input?.tool_input ?? null).slice(0, 500) };
  try {
    appendFileSync(join(runDir, 'gate.jsonl'), JSON.stringify(line) + '\n');
  } catch {
    return 2;
  }
  return d.verdict === 'allow' ? 0 : 2;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let text = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (c) => (text += c));
  process.stdin.on('end', () => {
    let code = 2;
    try {
      code = runGate(process.argv[2] ?? '', text);
    } catch {
      code = 2;
    }
    if (code !== 0) process.stderr.write(DENY_TEXT + '\n');
    process.exit(code);
  });
}
