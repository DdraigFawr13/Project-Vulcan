#!/usr/bin/env node
// Print the fixed prompt for one blind tester session (docs/specs/blind-playtest.md, "Tester session and gate"):
//   node tester-prompt.mjs --brief <brief.md> --commit <sha> --view desktop|phone --parent <session id>
//     [--seed 42] [--page <repo path>] [--dir <app folder in the repo>] [--data <built files .tar.gz>] [--max-actions N] [--max-minutes N] [--repo <repo folder in the tester>]
// Line 1 is the run id, the rest is the prompt. The brief travels base64-encoded, and only from its
// "## Blurb" heading on, so notes above that heading never reach the tester.
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { dirname, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { readRequest } from './tester-setup.mjs';

/** The part of brief.md the tester gets: "## Blurb" on, with 2-4 numbered goals under "## Goals". */
export function testerBrief(text) {
  const from = text.search(/^## Blurb$/m);
  const goals = text.search(/^## Goals$/m);
  if (from < 0 || goals < from) throw new Error('the brief needs "## Blurb", then "## Goals"');
  const count = (text.slice(goals).match(/^\d+\. /gm) ?? []).length;
  if (count < 2 || count > 4) throw new Error(`the brief needs 2-4 numbered goals, not ${count}`);
  return text.slice(from).trimEnd() + '\n';
}

export const newRunId = (view, now = new Date()) => `${now.toISOString().slice(0, 16).replace('T', '-').replace(':', '')}-${view}`;

/** @returns {string} the prompt; `scripts` is this folder's path inside the repo. */
export function testerPrompt({ repo, scripts, brief, ...req }) {
  const request = JSON.stringify({ ...req, brief: Buffer.from(testerBrief(brief)).toString('base64') });
  if (request.includes("'")) throw new Error("the request can't hold a single quote");
  readRequest(request);
  const { commit, parent } = req;
  return `You are a playtest tester. This turn is setup only; do exactly these steps and don't open or search any file.

1. Run exactly: git -C ${repo} fetch -q --depth=1 origin ${commit} && git -C ${repo} checkout -q --detach ${commit}
2. Run exactly: node ${repo}/${scripts}/tester-setup.mjs '${request}'
3. If it prints ready, call send_later with delay_minutes 1, initiation own_followup and the message "Invoke the skill playtest-gate and follow it. If the skill is unknown, send that to session ${parent} with send_message and stop.", then end your turn.
   If step 1 or 2 prints anything else, send that line to session ${parent} with send_message and stop.`;
}

// realpath: the master runs these through a symlinked skill folder.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    const str = { type: 'string' };
    const { values: v } = parseArgs({
      options: { brief: str, commit: str, view: str, parent: str, seed: str, page: str, dir: str, data: str, repo: str, 'max-actions': str, 'max-minutes': str },
    });
    const here = dirname(fileURLToPath(import.meta.url));
    const root = execFileSync('git', ['-C', here, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
    const runId = newRunId(v.view);
    const prompt = testerPrompt({
      repo: v.repo ?? root,
      scripts: relative(root, here),
      brief: readFileSync(v.brief, 'utf8'),
      runId,
      commit: v.commit,
      view: v.view,
      seed: Number(v.seed ?? 42),
      parent: v.parent,
      ...(v.page ? { page: v.page } : {}),
      ...(v.dir ? { dir: v.dir } : {}),
      ...(v.data ? { data: v.data } : {}),
      ...(v['max-actions'] ? { maxActions: Number(v['max-actions']) } : {}),
      ...(v['max-minutes'] ? { maxMinutes: Number(v['max-minutes']) } : {}),
    });
    console.log(`${runId}\n${prompt}`);
  } catch (e) {
    console.error(`tester-prompt: ${e.message}`);
    process.exit(1);
  }
}
