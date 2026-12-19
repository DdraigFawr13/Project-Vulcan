# 6E review (dark paths), 2026-12-15

The `phase-review` for Phase 6E, run as a design thread: findings, numbers and proposals only, no fixes in this PR (VR-74). Every 6E slice, the balance pass (V-359) and the avenger's wrongs (V-365) are merged on main `8ccf7c9`. Data: `/mnt/project-files/vulcan/6e-review/` and the two balance folders, `6e-balance/` and `6e-avenger/run4/`. Morgan's page: https://claude.ai/artifact/4hBAjHWK5JeEwUGGDHZVxp. Round: `questions-6e-review-1` on the form inbox. Decision row: V-370.

## 1. Measured

Two sets of runs at default levers, the six picker valleys: V-359's (main `1da6ea1`, 37 valley-years) and V-365's run 4 (main `83dda8b` plus the avenger's wrongs, 38 valley-years). A fresh ten-year run was started and stopped (section 6).

| Valley | Years (run 4) | Town paths, in order (run 4) | Killings |
| --- | --- | --- | --- |
| Anvil | 9 | none | 0 |
| Glen | 10 | cult d1511, pilgrim d1763, feud d2183 | 1 |
| Ledger | 6 | cult d1259, pilgrim d1511, lawless d1931 | 3 |
| Crow | 5 | cult d1091, pilgrim d1343 | 0 |
| Smoke | 4 | cult d251, pilgrim d503, free valley d1091 | 0 |
| Tallow | 4 | free valley d671, cult d1091, lawless d1259 | 0 |

- **Met (V-251, V-252):** every valley began and ended a person path; no two valleys walked the same set; 16 person paths and 5 town paths seen across both runs (targets 10 and 3); 4 killings in 38 valley-years (target 2 to 8).
- **The cult is the commonest town story:** it began in 5 of 6 valleys in both runs, and in 4 of them the pilgrim town followed exactly 252 days later (Crow, Glen, Ledger, Smoke). Prophets open in every valley (2 to 7 each), the cult town needs 25% of grown-ups in one creed, and the pilgrim town needs one prophecy come true. The same pair in the same order is a sameness signal, like the story-order miss of Phase 6.
- **Never seen in 75 valley-years:** the hard town, the tight-fisted town, the emptying town and the witch-hunt town. The feud town came once (Glen run 4, after V-365). The jealous rival never opened.
- **Killings cluster:** Ledger's 3 of 4 in six years came from one chain: a killing gives grown kin `kin-killed` for life and the colony a `feud` turning point (`colony.json` `from: dark.killed`), and both open the avenger in both houses.

## 2. Why the four towns never come (code read)

- **Hard town:** needs the Punishment law at the stocks or harsher for a year (`townpath/tests.ts` `hard`); the law starts at None and only the player moves it. Never seen because the runs keep default levers; it is the player's choice by design.
- **Tight-fisted town:** reachable on defaults (hunger asks the Strangers law closed from Those in need, `colony.json`), but needs 3 strangers in a year with none staying while a miser walks or hunger asks. Strangers come rarely enough that 3 a year is seldom met.
- **Emptying town:** counts only those who left or fled (`townpaths.json` `gone`), never the dead (`tests.ts` `emptying` needs gone above stayed). A town emptied by hunger or sickness never qualifies.
- **Witch-hunt town:** needs an agreed accusation in each of 4 seasons running (`townpath/world.ts` `witch`). Agreement needs half the moot to fear the accused or be the zealot's friends (`dark/zealot.ts`, `accuse.share` 50), each zealot accuses once, and the same path opens again only after 28 days. Tallow had 12 witch-hunters and 9 accusations in four years; the town never began.

## 3. Whole-diff review (S6 to S8, balance, avenger: about 4,600 lines under `src`)

`design-reviewer` on the eight 6E commits since 2026-12-14; each finding below was checked in the code before listing.

- **The avenger waits on any raw wrong, not one about the foe** (`calling/bar.ts` `memoryFor` filters by memory id and weight, never by the path's `about`; `callings.json` `waits`). A man shamed by A and freshly slandered by B moves on A. Design bug; the fix is a test field that requires the memory to be about the path's foe.
- **An avenger with no grown foe never ends by its foe:** `dark/open.ts` `aboutOf` leaves `about` 0 when no passing test names a grown-up; `dark/reach.ts` `victimGone` then returns false and `dark/kill.ts` skips it. Found in code, not seen in a run.
- **The killing chain has no brake** beyond one path a person and 28 days between openings: a paid blood price does not soften `kin-killed`.
- **Content ids in the engine:** `townpath/signs.ts` tests `kind === 'feud'` (the id is already in `colony.json` `"feud": "feud"`). GAME-04, tidy.
- **Rejected:** `townpath/system.ts`'s `'hard'` lookup is the `holdWay` test tool, not play. Child safety held: avenger victims, the accused, the robber and the gibbet are grown only (`kill.ts`, `zealot.ts`, `defy/rob.ts`, `build/burial.ts`); a child who finds a robbed grave gets only the `robbed` memory. No `Math.random` or clock reads under `src/engine`.
- **Not read:** `townpath/ends.ts`, `leans.ts`, `dark/hunt.ts`, `defy/hear.ts`, `defy/fine.ts`, the screen diff of #349 (its browser spec `landmarks.spec.ts` covers it).

## 4. Left from the builds (DARK_BALANCE notes)

- The cunning curse and the standing stone's `grudges` lists do not take V-365's six new wrongs.
- Grave-robbers open (Smoke 5, Anvil 3 at V-359) but were never seen at a grave nor sold to the pedlar: the path goes dry before the cart.
- The jealous rival never opened, even with the grudge lasting a year (V-359).

## 5. Playtest and overruns

- **Playtest:** not played at 390 px in this thread. The two 6E screen slices were checked by their own browser specs (`darkpaths.spec.ts`, `landmarks.spec.ts`) and screenshots (S8 build: `/mnt/project-files/vulcan/6e-s8-build/`), reused on Morgan's page. The paths that need a playtest (a town way, a killing) take years of play to reach.
- **Overruns (thread-times):** `npm run check` over its 40 s budget in every 6E build from S7 on (58 to 64 s, sims running beside it); the PHASE_6E reading list sits at its cap (8,984 of 9,000 bytes); the 6E balance and avenger runs took 2 h and 3 h, past the three-run box, because towns of 30 run 20 minutes a game year on four shared cores.

## 6. Fresh ten-year run (main 8ccf7c9)

Started 2026-12-15 on `8ccf7c9` (anvil/1, glen/1, ledger/1, tallow/1, ten years) and stopped at years 2 to 3 when Morgan paused the project; partial JSON in `/mnt/project-files/vulcan/6e-review/partial/`. Not used: the fix build's ten-year balance run (V-370) replaces it.

## 7. Answers (V-370)

Morgan answered q1 to q4 on 2026-12-15, every recommendation; the veto list was not reached, so its defaults stand and stay open for veto.

- **q1 cult:** the cult town needs a third of grown-ups (`share` 33, was 25); a prophecy come true while the cult town holds feeds the cult (its line) instead of opening the pilgrim town.
- **q2 unseen towns:** witch-hunt after an agreed accusation in 2 seasons running (`n` 2, was 4); the emptying town counts the dead as gone; tight-fisted after 2 strangers in a year with none staying (`n` 2, was 3). The hard town stays the player's lever.
- **q3 killings:** a paid blood price, or a sentence carried out on the killer, lets the dead one's kin set the killing aside: it no longer opens the avenger. The feud between the houses still runs its year.
- **q4 avenger:** the waiting stage passes only on a raw wrong about the path's foe; re-measure ten years on six valleys, and if killings fall under 2, loosen elsewhere with a card.
- **Defaults:** V-365's six wrongs and its waiting and peacemaker odds stay; an avenger with no grown foe ends at once; the cunning curse and stone grudges take the six new wrongs; the feud kind moves to content; one fresh build thread, then one ten-year balance run on six valleys; the jealous rival and the grave-robber stay rare.

## 8. Fixes as built (V-371) and the balance run

Built in one PR as V-370 §7 says; detail in the V-371 row. Balance run: the six picker valleys side by side at default levers on the first build commit `b2a4548`, ten years asked, stopped after 2 h at 32 valley-years (towns of 20 or more ran about 10 minutes a game year on 4 shared cores). Data: `/mnt/project-files/vulcan/6e-fixes/` (one JSON a valley, `summary.txt`).

| Valley | Years | Town paths (day begun) | Avengers (how ended) | Killings |
| --- | --- | --- | --- | --- |
| Anvil | 8 | cult d2519 | 1 (talked round) | 0 |
| Crow | 4 | cult d1091, pilgrim d1343 | 0 | 0 |
| Glen | 8 | none | 6 (2 talked, 3 killed, 1 no foe) | 3 |
| Ledger | 5 | lawless d1343 | 3 (1 killed, 2 no foe or foe gone) | 1 |
| Smoke | 4 | cult d251, pilgrim d503, cult d1343 | 0 | 0 |
| Tallow | 3 | lawless d755, free valley d1007 | 2 (1 killed, 1 talked) | 1 |

- **Killings:** 5 in 32 valley-years (target 2 to 8), each heard at the moot under the Killing law (`defy.punished` 5). The card for under 2 is not needed. Glen's 3 came from separate avengers, not one chain.
- **Cult:** began 4 times in 3 of 6 valleys (was 5 of 6), now at a third of grown-ups. The pilgrim town still followed 252 days after it in Crow and Smoke, with no `town.cultFed`: the prophecy came true in the year before the cult town began (the prophet's own, before the sect drew a third). Fixed after the run: a prophecy from the year before the cult town began feeds it too (`world.test.ts`); not re-measured.
- **Still never seen:** the witch-hunt (accusations 0 to 4 a valley), the tight-fisted and emptying towns, the feud town, the hard town (the player's lever). Deaths stayed low (1 to 7 a valley), so the emptying town had little to count. Left for the Phase 7 review.
- **After the run, not measured:** the emptying town's end counts the dead as its test does (design review).
