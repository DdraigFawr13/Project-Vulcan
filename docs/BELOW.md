# Below: beasts, breaches and the restless dead (Phase 8 Slice 7)

Detail for Slice 7 of `docs/phases/PHASE_8.md`; the design is `docs/THREATS.md` section 2 "Below". Mines and caves are `docs/INTO_THE_MOUNTAINS.md` and `workings`; the necromancer is `docs/THE_DEAD_AND_FEY.md` (V-357, V-362); who stands is `docs/THE_FIGHT.md` (V-376); the pace is `docs/STORYTELLER.md` (V-380). This file holds the mock-up's measurements and answers (V-434).

## Mock-up (2026-12-26)

Round `questions-p8-s7-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/2sMJnrvicmh6mawZa1iNZK (Anvil's opened caves, the proposed card drawn into the live game at 390 px, sample lines, a three-valley table). Recommendations taken as answers (Morgan's standing choice for mock-up rounds, 2026-11-28); Morgan approved every recommendation on 2026-12-26 and the round is closed. A fresh reviewer read the page: 23 findings, all taken as a change to the design, the page or its stated limits.

- **Measured** (main `14ac946`, settings left alone, 1,008 days each; runner and data in the project files `vulcan/p8-s7-mockup/`):

| | `anvil/1` | `smoke/2` | `tallow/1` |
| --- | --- | --- | --- |
| First cave opened (run day, from 0) | 17 | 432 | 817 |
| First of 40 tiles or more | 17 | 1,000 | 831 |
| Biggest opened | 250 | 55 | 71 |
| Opened, 40 or more / 150 or more | 4 / 1 | 1 / 0 | 3 / 0 |
| Deepest level dug | 3 | 3 | 2 |
| Armed on day 335 | 10 of 12 | 8 of 8 | 6 of 6 |
| Would stand with two beside them, day 335 | 3 of 12 | 6 of 8 | 5 of 6 |
| The same under The willing (a second run) | 2 of 11 | 7 of 10 | 5 of 6 |
| Living / graves at the end | 22 / 2 | 19 / 1 | 11 / 2 |

- Cave size here is cave floor joined edge to edge, as people walk (`paths` cuts no closed corner). `map.opened`'s `tiles` also counts dug tunnel and stops at 400, so it can't be the size.
- No mine reaches level 4. Only copper and tin (level 2), salt (2) and iron (3) are wanted; silver, gold, gems and obsidian lie on level 4 with no stock row. The deep aura spot and deep relic are out of reach too.
- No cave tile touches water at the making of six valleys, levels 2 to 4; no opened cave held any. Only a rain flood could bring water to one.
- Anvil with every ingot at Plenty: Hrakmar died on day 149, Thura robbed the grave, and Zharra spoke with him from day 196 but never raised (no teacher, no book).

## Answers (V-434; recommendations)

- **q1 What lives in an opened cave:** its size decides. Under 40 tiles, old bones. From 40, a giant spider brood (`giant-spider`); from 150, the great boar (`twrch`). The afanc comes only when flood water in the workings reaches a cave of 40 or more. No cave bear: bears den in cliffs (V-193). Biomes in `creatures.json` don't bind below.
- **q2 How a breach goes:** a storyteller kind `breach` whose cause is the `map.opened` line of a cave with something in it, never before day 336. Signs first, found by whoever works below; nobody below, no sign. It holds the cave: nobody digs in the tunnel that met it, the rest of the mine goes on. After about 7 days, hungry, it comes up by night to the nearest fold or store. It ends killed, driven off (back after about 28 days), walled in, or gone to the deep after about 84 days.
- **q3 What the colony can do:** a standing order for the miners, Caves: Leave open (the start) or Wall up, a Build sheet row beside Defences. It covers every cave with something in it. The miners wall each gap with stone; what lies beyond is lost until the order goes back and they take the walls down. The first sign, or the coming up if there was no sign, raises a card: "Wall the cave up" (stone needed of stone held), "Let the willing keep arms" (Militia law; who would, as a guess, V-430), Say nothing (its price).
- **q4 The deepest level:** a Stores row "Silver and gold", None at the start. Above None the miners deepen the colony's deepest mine to level 4 and search from its foot as they do for tin. It feeds enchanting, whose rare things already name silver, gold and gems. Opening a cave of 150 or more there wakes the old dead.
- **q5 The restless dead:** they rise when a necromancer who has raised someone is cast out or worn out (path ends `cast`, `worn`), or when level 4 wakes them. Every unburnt grown dead in a grave walks for three nights, dusk to dawn, to what it lost: the robber of its grave, its killer, else its own home and kin. It strikes only a grown-up who stands in its way, never its own kin; a blow can wound and rarely kill; one who stands and wins lays it down. A card offers two acts: the dead law to Burn (those walking go to the pyre as they are laid down) or a cairn over the graves already dug.

## Defaults (the round's veto list; blank means each stands)

- Hard limit (V-250 q6): no child is near a beast or the dead; a child's grave never opens; the dead pass by any house with a child in it.
- Nothing rises under Burn, or from under a cairn.
- The boar climbs stairs. Where there is only a ladder it digs its own way up, in twice the time. Spiders climb both.
- Nobody is sent below. On the bell those who keep arms gather at the mine mouth, never in it, and each weighs standing (V-376).
- Caves opened in the first year stay quiet until day 336. Weight a little under a raid's (2 against 3, a proposal); never in the quiet after a death. A host starts a quiet spell too.
- The Defences row may ask a guard post by the mine mouth. New: posts today stand at the town's edge after a wolf pack.
- Time stops only on the first sign and on the coming up.
- Older saves don't open.

## For the build

- Two parts: beasts, breaches and Caves; then Silver and gold, level 4 and the dead.
- Every day count, weight and stone cost above is a guess to tune; no breach code exists. The card's 12 stone is 6 gap tiles at drystone's 2.
- Wall-up cases to settle: a beast already out is not walled in; nobody is walled in; too little stone means a wait, and the line says so; a tunnel that runs through a cave is cut off with it (Anvil's north tunnel is); a live beast behind a wall is there again when the order goes back.
- Rare on purpose, so measure it at the balance: boar homes (1 in three valleys), the afanc (none), a necromancer's bad end (none seen). A ten-year Anvil had 8 graves (`docs/THE_DEAD_AND_FEY.md`), so a host is a few people known by name.
- Under The willing, Anvil had one person keeping arms on day 335 (low spirits, a faction against it), so arms alone can't be the answer.
- Spiders, afanc and walking dead need stand-in art (Slice 10 lists the real art).
- Anything new on the Laws or Build sheet needs its row wired by hand (the raids build found two laws missing).
