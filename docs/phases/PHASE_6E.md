# Phase 6E: Dark paths

The shadow of callings, before 6F: a person, and sometimes a whole town, slides toward something worse, out of what colonists already remember, believe and resent; each path shows signs, can be turned back, and ends. From Morgan's message of 2026-11-20 (grim paths for people or whole towns) and the design form https://claude.ai/artifact/6tzW3PAPMzunp2kvR58WtZ, every recommendation plus Morgan's notes (V-250). The spec's own forks are on the spec form https://claude.ai/artifact/ArL8xw58zX43AHTACcBVZN.

Hard limits (Morgan, design form q6): no harm to children and no sexual violence. Everything else that follows from the rules may happen, told in the ledger's short, plain voice. The magic paths (necromancer, fey-touched, hunting the Gifted) go to Phase 7 on this frame, and the restless dead host and town of the dead to Phases 7 and 8. Later: the turncoat, confession.

## Status

- [x] Design form answered, 2026-11-20, every recommendation plus notes (V-250)
- [x] Spec form answered, 2026-11-28, every recommendation (V-251); more paths too (V-252)
- [ ] Slice 1, the frame and the first paths (engine): part A merged 2026-11-29 (the frame, the drunkard, the light-fingered); part B (the slanderer, the gambler, the coward) next
- [ ] Slice 2, crime and punishment (engine)
- [ ] Slice 3, outlaws in the woods (engine)
- [ ] Slice 4, faith's shadow (engine)
- [ ] Slice 5, dark paths on screen, part 1 (screens)
- [ ] Slice 6, town paths and the world (engine)
- [ ] Slice 7, the dead law and marks on the land (engine)
- [ ] Slice 8, dark paths on screen, part 2 (screens)
- [ ] 6E balance and review

## The rule all of this keeps (V-041, V-049)

The player never picks the villain. Nobody starts a path because the player chose them, and no lever names a person. The player shapes conditions (rations, punishments, feasts, what is built, how strange ways and the dead are treated) and people choose. Every stage's line names the memory, belief or grievance behind it. The player sees every path, marked "secret, nobody knows yet" until the valley finds out (design q4). A town that fails is a story: these paths are tuned so each valley goes its own way, not toward survival (north star, 2026-11-20).

## Design (VR-62)

Detail, with what each system owns, reads, fails on and tests: `docs/DARK_PATHS.md`.

Systems by slice: the frame (stages, secrets, luck and pushes; the drunkard, the light-fingered), crime and punishment (period punishments, rare killings, the gallows; the bully, revenge), outlaws, faith's shadow (the hermit's cell, the strange one, the prophet and cult, the zealot, the Strange ways law), town paths and the world's answer, the dead law and marks on the land, and two screen slices.

Levers (V-041): the Punishment laws (Slice 2), the Strange ways law (Slice 4, Welcome / Watch / Drive out), the dead law (Slice 7, Bury / Burn / Raise a cairn); rations, feasts, the Strangers law, the Lord law and the Build sheet's rows, which paths already answer. Nobody is picked to be judged, hanged, cast out or pardoned.

Left out on purpose: choosing who is guilty or hangs (V-041); a storyteller that picks a villain without an opening.

## Slices and order

Each slice gets a mock-up form, then a fresh build thread (VR-74). A slice over 1,200 lines splits (VR-58). 6E's slices change what people feel and do, not where they walk, so they can build beside 6D where the systems are apart (spec form q1); "Waits for" names where they meet.

### Slice 1: the frame and the first paths

Mock-up: Engine (ten years on the six balance valleys: paths opened, by history, luck or a push; stages reached; who found out and when; endings; sample lines). Done when: a path's stage line cites its memory or belief and the days on the stage before; luck never opens a path whose opening is unmet; a secret path turns known only through a sign seen or a tale; no path opens for a child (content check); `npm run check` green.

- Waits for: nothing in 6D. Not built at the same time as 6D Slice 3, which also changes `defy` and `colony`.
- Reading list: `docs/DECISIONS.md` V-160 V-174 V-189 V-201 V-188; `src/engine/calling/MODULE.md`; `src/engine/defy/MODULE.md`; `src/engine/inn/MODULE.md`; `docs/APPRENTICES_AND_CALLINGS.md`; `docs/DARK_PATHS.md`

### Slice 2: crime and punishment

Mock-up: Engine (ten years on the six valleys: crimes by kind, sentences given, refused and carried out, killings and their chains of cause, the bully and the revenge paths). Done when: a killing's line walks back to the lifelong memory that opened the path; a sentence is talked over at the moot and carried out only by those whose answer obeys, with a line; a gallows refused by enough people falls back as the spec form says; a child is never a target (test). Over 1,200 lines it splits: the laws and sentences; then killings, the bully and revenge.

- Waits for: 6D Slice 3 (the moot), where sentences are heard.
- Reading list: `docs/DECISIONS.md` V-157 V-158 V-173 V-174 V-181; `src/engine/defy/MODULE.md`; `src/engine/law/MODULE.md`; `src/engine/health/MODULE.md`; `src/engine/colony/MODULE.md`; `docs/DARK_PATHS.md`

### Slice 3: outlaws in the woods

Mock-up: Engine (ten years on four valleys: who was cast out or went to the woods, where they camped, raids, who joined them, pardons, the lord's men). Done when: a cast-out person who stays camps out of sight of the green with a line; a raid on the store cites the camp's hunger; a pardon at the moot brings them home with a line.

- Waits for: 6E Slice 2. Reads 6C's lord and forest and 6W's camps; no 6D system.
- Reading list: `docs/DECISIONS.md` V-206 V-209 V-222 V-226 V-240; `src/engine/defy/MODULE.md`; `src/engine/lord/MODULE.md`; `docs/TRIPS.md`; `docs/DARK_PATHS.md`

### Slice 4: faith's shadow

Mock-up: Engine (ten years on four valleys of different faiths and magic attitudes: cells, prophets, cults and their sect names, accusations, the Strange ways law's answers). Done when: a cult's sect takes a name from its faith's `schismNames` with a line; an accusation at the moot names who agreed; the Strange ways law's answers are law events.

- Waits for: 6D Slice 3 (accusations are heard at the moot); 6E Slice 1.
- Reading list: `docs/DECISIONS.md` V-187 V-155 V-169; `src/engine/faith/MODULE.md`; `src/engine/tales/MODULE.md`; `src/engine/self/MODULE.md`; `docs/DARK_PATHS.md`

### Slice 5: dark paths on screen, part 1

Mock-up: UI at 390 px (the path on the person sheet, "secret, nobody knows yet", why?; the Punishment and Strange ways rows; the player-only map marks for a stash, night lights and camp smoke). Done when: every new law row is set while paused; `npm run test:browser` passes with the new checks in their own spec.

- Waits for: 6D Slice 4 (both change the Laws sheet); 6E Slices 1 to 4.
- Reading list: `docs/UI_STYLE.md`; `src/ui/MODULE.md`; `src/worker/MODULE.md`; `src/render/MODULE.md`; `docs/ART.md`

### Slice 6: town paths and the world

Mock-up: Engine (ten years on the six valleys, one made hard and one made hungry: which town path each valley took, when and why, how it ended; the lord's favour, traders and strangers that answered). Done when: only one town path holds at a time, with a line citing the share of the colony behind it; a child raised in it holds its belief; a trader shuns a cult town with a line. Over 1,200 lines it splits: town paths; then the world's answer and strangers on a path.

- Waits for: 6D Slices 6 and 7 (the pedlar, ruins and the stage the epithet sits beside); 6E Slices 2 to 4.
- Reading list: `docs/DECISIONS.md` V-159 V-222 V-244 V-245; `src/engine/colony/MODULE.md`; `src/engine/lord/MODULE.md`; `docs/GROWING_TOWN.md`; `docs/DARK_PATHS.md`

### Slice 7: the dead law and marks on the land

Mock-up: Engine (ten years on four valleys of different faiths: what was done with the dead, who grumbled, which marks stood, which tales they drew). Done when: the dead law's answers are law events and a faith that abhors burning leans against it; a mark ages and draws tales, with a line.

- Waits for: 6E Slice 2 (the gibbet). Can build beside Slice 6.
- Reading list: `docs/DECISIONS.md` V-116 V-140 V-187; `src/engine/faith/MODULE.md`; `src/engine/tales/MODULE.md`; `src/engine/care/MODULE.md`; `docs/DARK_PATHS.md`

### Slice 8: dark paths on screen, part 2

Mock-up: UI at 390 px (the town's epithet beside the mood word and in recaps, the dead law row, marks drawn beside their neighbours, the gallows, stocks and pillory). Done when: every new mark draws; `npm run test:browser` passes.

- Waits for: 6D Slice 8 (both add art and change the top bar); 6E Slices 6 and 7.
- Reading list: `docs/UI_STYLE.md`; `docs/ART.md`; `src/ui/MODULE.md`; `src/render/MODULE.md`

### 6E balance and review

Ten game years on the six balance valleys (V-243) against the 6D numbers, held to the spec form's q9 numbers and V-252's variety target. A valley where a bully rules, a cult takes the town or everyone leaves is a story, not a bug, as long as its ledger says why (VR-34). Then the `phase-review` skill.
