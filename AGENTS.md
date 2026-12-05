# Agent instructions

Project Vulcan (working title): a RimWorld-style colony sim in the Story Generator's world, where colonists interpret laws rather than obey them. TypeScript, Phaser 4, Vite; the simulation runs deterministically in a Web Worker. Vercel deploys from `main`.

Shared rules come from AI-Master-Instructions through CLAUDE.md (`.claude/master/RULES.md`). Don't edit synced files; see `.ai-master.json`.

## Start here (read only these, then your reading list)

1. [docs/AGENT_BRIEF.md](docs/AGENT_BRIEF.md): one page of binding rules, flow, commands.
2. [docs/CODEMAP.md](docs/CODEMAP.md): every module, its purpose and exports.
3. The current `docs/phases/PHASE_N.md`: its Status section and the reading list of your milestone.
4. [docs/LESSONS.md](docs/LESSONS.md) entries for your area.

Open `docs/RULES.md`, `DECISIONS.md`, `ARCHITECTURE.md`, `TOOLKIT.md` and `ART.md` only at the section you need. Any screen work reads `docs/UI_STYLE.md` first.

## Local checks (run before pushing)

- While iterating: `npm run test:related -- <changed files>`.
- Every push: `npm run check` (test-traps warnings, drift, format, types, boundaries, limits, shape ratchet, code map, reading, quick tests, build). Before ready: `npm run check:all` on the final commit (a hook refuses the ready mark otherwise) and `npm run test:browser` once (VR-67). CI runs `npm run check:all`.
- Shape ratchet (`npm run shape`, `-- --list` names offenders): long or tangled functions, copied helpers and contracts over 6 KB may not grow in number; after a refactor lowers one, run `npm run shape -- --update`. Search for an existing helper before adding one (`refactor` skill).
- Coverage: `npm run coverage` (full suite with V8 coverage, then one line per system) at each phase review; not part of `npm run check` or CI.
- Test time budgets (VR-67): `npm run check` under 40 s; `npm run check:full` under 120 s (V-200).
- UI or render changes: also `npm run test:browser`.
- Map or terrain changes: `npm run map:stats` (the seed table against Phase 1's done-whens; seeds in `src/engine/map/seeds.ts`) and `npm run map:render` (PNGs in `tmp/maps/`, not committed), as the `map-check` skill says.
- After adding or changing a module's `index.ts` or `MODULE.md`: `npm run codemap`.

Cloud sessions: the synced session hook installs Node 24.19.0 and npm 11.9.0 and sets `PLAYWRIGHT_CHROMIUM_PATH`; never download them by hand.

## What CI runs

`ci.yml`: `core` (`npm run check:all`) and `browser` (the browser tests on the production build, in Playwright's image), target under 5 minutes. It runs once, when a PR is marked ready, never on a draft or on `main` (VR-54): open PRs as drafts, push freely, check locally, mark ready only when done. A push to a ready PR re-runs CI. `prune-merged-branches.yml` deletes merged branches until GitHub's auto-delete setting is on.

## Autonomous runs

Approved by Morgan in https://github.com/DdraigFawr13/Project-Vulcan/pull/299 (2026-12-05, V-296). Used by the `autonomous-run` skill.

- Cap: 3 slices or 8 hours
- Allowed: Bash(npm ci)
- Allowed: Bash(npm run check)
- Allowed: Bash(npm run check:full)
- Allowed: Bash(npm run check:all)
- Allowed: Bash(npm test:*)
- Allowed: Bash(npm run test:related:*)
- Allowed: Bash(npm run test:browser:*)
- Allowed: Bash(npm run codemap)
- Allowed: Bash(npm run shape:*)
- Allowed: Bash(npm run map:stats)
- Allowed: Bash(npm run map:render)

GIT-07, GIT-08 override: in an autonomous run, a slice thread marks its PR ready and never merges or turns on auto-merge; the run's coordinator merges after its reviewer.

## Overrides

Master rules this project deliberately changes; the same entries are in `.ai-master.json`.

- **CTX-01, CTX-02, CTX-03**: no HANDOFF.md. Sessions start from AGENT_BRIEF and the phase spec; status lives in the spec's Status section, the plan's phase table and CHANGELOG, updated at each merge.
- **SRC-04**: DECISIONS is a one-line table; its decisions serve the pillars in the project plan's §1.
- **GAME-05**: old saves need not load before launch.
