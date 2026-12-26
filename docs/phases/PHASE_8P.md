# Phase 8P: The play pass

The valley already makes stories; this pass gives the player something to decide in them, shows what each decision caused, and makes the world outside answer. Morgan approved the plan and decision card in chat on 2026-12-21 (V-390). Plan page https://claude.ai/artifact/F6h2ZZZpgrzzrqJut6g87g; card mock-up https://claude.ai/artifact/2zzizMgJ7YBTx71YQrXvMM. Measurements, the approved card and the option not taken: `docs/PLAY_PASS.md`.

It runs between Phase 8 Slice 4 (done) and Slice 5. Slice 5 part 1 (fence, gate and traps, #394, V-389) has merged; the rest of Phase 8 Slices 5 to 12 waits. Hard limits stand (V-250 q6): no harm to children, no sexual violence.

## Status

- [x] Plan and decision card approved 2026-12-21 (V-390)
- [x] Bell stays on screen beside a long alert (with this spec)
- [x] Slice 1, quiet the valley (UI): built (V-391, V-393, `docs/QUIET_VALLEY.md`); year-1 alerts 69, 42, 290
- [x] Slice 2, the moot asks you (UI): built (V-394, `docs/DECISION_CARDS.md` "Build"; year-1 cards 11 and 10, pauses with a choice 73% and 100%); the reworded herbs line shipped with Slice 3
- [x] Slice 3, what came of it (UI): built (V-396, `docs/WHAT_CAME_OF_IT.md` "Build"; choices with a result reached by "why?" 82% to 89% on four valleys)
- [x] Gate dropped by Morgan 2026-12-22 (V-399)
- [x] Slice 4, a world that notices (engine): built (V-403, `docs/WORLD_NOTICES.md` "Build"; arrivals shared 60%, 67%, 50% against the aim of 50%)
- [x] Slice 5, a valley with a purpose (UI): built (V-418, `docs/VALLEY_PURPOSE.md` "Build")
- [x] Slice 6, someone to follow (UI): built (V-421, V-424); signed off 2026-12-24
- [x] Speed pass (V-425); 14 min a year at 30 accepted (V-427)
- [x] Balance and review (V-426, V-427, `docs/PHASE_8P_REVIEW.md`)
- [x] Fixes (V-428)
- [ ] Choices: `docs/HARDER_CHOICES.md`; engine built (V-430), screen next

## The rule all of this keeps (V-015, V-041)

A choice acts through a law, a stock level, a building want or what the valley knows. It never gives one person a task, moves anyone or picks a target in a fight. Colonists still weigh it and may refuse. New with V-390: a card may let the valley hear a secret about a named grown-up, never a child's; that tells people something and orders nobody, and what follows is the valley's own law.

## Design (VR-62)

- **Cards (Slices 2, 3).** Owns: content `cards.json` (the lines a card answers, its words, two or three choices, each choice's lever and its likely cost) and a row per card raised (card, line, choice or held, tick), which holds its lines like a memory (V-177). Raised by: a queue in engine state fed by each card's lines, whether or not the player's stop settings pause on them. Reads: the line, the law weighing for who would welcome or resent a choice. Gives: a command for the choice, a ledger line that later lines cite. Lever reused: `setLaw`, `setStock`, `setBuild`, `takeAsk`; one new command, letting the valley hear a secret, through `dark`'s own spreading. Fact home: `cards.json`. Fails: a line with no card stops as today. Test: no choice's command names a person to do a task. Headless checks choose the first choice that is not "say nothing". Rules the checks found: `docs/PLAY_PASS.md` "Settled by the spec checks".
- **Alerts (Slice 1).** Owns nothing new: `events.json` `notable` and the emitting systems' own limits. Fails: a need that lasts still alerts. Test: alert counts for year 1.
- **Arrivals (Slice 4).** Grown from band `strangers.ts` and `strangers.json` `draw`. Reads: laws, town path, songs, regard. Lever reused: every law. Fails: a valley nobody has heard of still gets the base odds. Test: the same seed under two law sets.
- **Promise and aims (Slice 5).** Owns: the promise and the season's aim (a row each, with their causes). Reads: founders' traits and homes, stores, leans, asks, threats. Gives: starting laws through `setLaw`; a line when kept or broken; the chronicle's judgement. Fails: no aim fits, so none is offered. Test: every aim cites the state it came from.
- **Following (Slice 6).** Owns: who is followed, a page setting and never a command. Reads: `tales`, `annals`, `self`. Fails: the followed one dies or leaves, and the page offers who comes next. Test: the same seed gives the same ledger with and without following.

Left out on purpose: direct orders and cards written by an LLM. No new dark or magic paths, trades or Phase 9 work in this phase.

## Slices

Numbers are starting targets, settled at each mock-up. Each unapproved slice gets its round, then a fresh build thread (VR-74); over 1,200 lines it splits (VR-58).

### Slice 1: quiet the valley (UI and engine)

Low needs and broken tools show on the strip and Stock, and alert only when they last or put someone at risk; a person's refusal of the same law is told once until it changes; a disbanded faction does not re-form on the same law within a season; fires fold into one line a day; the mood word weighs the sick and hurt; "keeps keep a watch" is worded right. Done when (V-391): year 1 raises at most 80 alerts on smoke/2 and 60 on tallow/1 at default laws, and 300 on smoke/2 at harsh ones (401, 293 and 2,828 on main `3f83cec`), no death, attack or food alert is lost, and the same seed's chronicle is unchanged. Answers and defaults: `docs/QUIET_VALLEY.md`.

- Reading list: `docs/QUIET_VALLEY.md`; `docs/PLAY_PASS.md`; `docs/UI_STYLE.md`; `src/engine/colony/MODULE.md`; `src/engine/needs/MODULE.md`; `src/engine/law/MODULE.md`

### Slice 2: the moot asks you

The stop card becomes the approved decision card. Eleven cards (V-392 dropped the festering wound): a dark path begins, a mine fall, a grave sickness, a hungry winter ahead, an attack, a stranger turned away, a dream, a village in need, a feud, a petition, the great work. A turning point leads to an act within 14 days unless a choice prevents it. Closing the card is "say nothing". Done when: 70% of pausing stops in year 1 carry a choice; year 1 at default laws gives 6 to 12 cards on smoke/2 and tallow/1, pausing or not (V-392: asks and law-answerable turning points come as cards too; measured 8 and 7); each card fits 390 px; every choice works while paused.

- Reading list: `docs/DECISION_CARDS.md`; `docs/PLAY_PASS.md`; `docs/UI_STYLE.md`; `src/engine/turning/MODULE.md`; `src/engine/dark/MODULE.md`; `src/engine/asks/MODULE.md`; `src/engine/story/MODULE.md`

### Slice 3: what came of it

A line caused by a choice names it. The season's chronicle opens with "What you decided", each choice with its result so far. The Laws sheet shows what each law caused this year. Done when: half of a year's choices other than "say nothing" have a cited result by the end of the next season, each reached by "why?". Answers and defaults (V-395): `docs/WHAT_CAME_OF_IT.md`; measured 64% to 86% once the lever's line cites the choice (none today).

- Reading list: `docs/WHAT_CAME_OF_IT.md`; `docs/PLAY_PASS.md`; `docs/UI_STYLE.md`; `src/engine/card/MODULE.md`; `src/engine/annals/MODULE.md`; `src/engine/log/MODULE.md`; `src/engine/law/MODULE.md`

### Gate: dropped (V-399)

No playtest holds a slice now.

### Slice 4: a world that notices

Strangers may come on any day; laws, the town's way and its name change who comes; village asks grow from 3 kinds to at least 12, none repeated within a year; a village helped or refused sends a different second visit. Done when: on three seeds, harsh and default laws share at most half their arrivals after the first season (the first four groups were the same people on the same days), and each arrival line names what drew them. Answers, rules and defaults: `docs/WORLD_NOTICES.md` (estimated 19%, 31% and 20% shared).

- Reading list: `docs/WORLD_NOTICES.md`; `docs/STRANGERS_AND_HOMES.md`; `src/engine/band/MODULE.md`; `src/engine/asks/MODULE.md`; `src/engine/region/MODULE.md`; `src/engine/card/MODULE.md`

### Slice 5: a valley with a purpose

Arrival ends with a founding promise the player chooses from three drawn from the band; it sets the starting laws and the chronicle judges it each year. Each season the moot offers two or three aims from the valley's real state and the player backs one. A broken promise is remembered. Done when: a new game asks a real choice within 2 minutes of Arrive, and the aim can be read at any time.

- Reading list: `docs/VALLEY_PURPOSE.md`; `docs/UI_STYLE.md`; `src/engine/self/MODULE.md`; `src/engine/law/MODULE.md`; `src/engine/annals/MODULE.md`

### Slice 6: someone to follow

Follow one colonist: their lines come first in the alerts and the chronicle; at their death their life is told in order and who comes next is offered. Founders' faces differ. Takes "lives of the notable dead" from Phase 8 Slice 11. Everyone's life is kept in short (V-420). Done when: a followed life reads as a story on one page (Morgan's sign-off).

- Reading list: `docs/SOMEONE_TO_FOLLOW.md`; `docs/UI_STYLE.md`; `src/engine/tales/MODULE.md`; `src/engine/annals/MODULE.md`; `src/engine/self/MODULE.md`
