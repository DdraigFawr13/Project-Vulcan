# Threats and the storyteller (Phase 8 detail)

Detail for `docs/phases/PHASE_8.md`. Written 2026-12-19 on main `e120532` from the plan's Phase 8 file, `docs/PHASE_7_REVIEW.md`, `docs/DARK_REVIEW.md` and the code named below. Research note: `docs/research/2026-12-19-threats-design.md`. The spec's forks are on round `questions-p8-spec-1` on the form inbox (five choices: threat pace, what raiders want, the Gifted in a fight, the four everyday spells as one set, dragons; the rest are vetoable defaults); Morgan's page: https://claude.ai/artifact/3FnJnof3WM5veW5p2eaDaN. Answers go in section 6 and a V-row.

## 1. What the game already has (read from the code)

- **A fight.** Wolves and outlaws are met by fight or flee (`herding` `fight.ts`, `flee.ts`), and bold armed grown-ups in earshot answer the cry (`cry.ts`, V-208). Wounds, blood, festering and death are `health`'s (P5.6 to P5.8).
- **Weapons and metal.** The smithy makes bronze and iron tools (P4, `crafts`); artifacts carry combat gifts (V-358).
- **Fighting spells in content.** `abilities.json`: fire burst, flame lash (fire), raise the flood (water, power 13), shake the earth (earth), call the storm (air, 13), dread (mind, 13), each `effect.kind` `damage`. No engine code casts them.
- **Pacing.** About one turning point a year weighted by the valley's state (`turning`, V-266), troubles (`colony`, V-298), weather events and floods (6F). The skip-ahead speed stops at notable lines (P2.7, V-026).
- **Neighbours.** The region screen names six to eight Story Generator sites with their history (`region`, V-031); the lord and the reeve (6C).
- **Below.** Four levels under the surface; adits, rock rooms, cave-ins, bad air, getting lost, knockers (6F Slice 6, V-305 to V-314); a deep aura spot.
- **The dead.** Graves, the dead law (Bury, Burn and the rest), the necromancer who raises a few (V-357, V-362).
- **Fire.** Lit fires burn fuel and warm a room (`fire`); nothing spreads yet. Sickness spreads by keeping apart or not (`care`); hunger is a trouble (`colony`).
- **Annals and marks.** Season and year recaps citing their lines (`annals`, V-191); carved stones of the most-told story, gibbets, graves and ruins (`marks`, 6E Slice 7). Tales already drift (V-140).

## 2. Systems (VR-62: owns, reads, gives, lever reused, fact home, failure, test)

- **Everyday spells (Slice 1).** Owns: one new `abilities.json` entry per quiet school, power 1 to 2, with no `jobs` so it is cast wherever a taught Gifted is awake (as kindle since V-373). Reads: the need it answers (section 3). Gives: a `gift.cast` line citing the need; rest spent; a cast someone sees is a tale (V-334). Lever reused: Strange ways law (Watch keeps casting to the household). Fact home: the ability entry. Fails: a valley with no taught Gifted never sees one. Test: a taught grown Gifted of each school casts at least 26 times in a year (half a week's one, a floor, not the aim).
- **The fight (Slice 2).** Owns: a fight row (who, where, sides, minute by minute while it lasts) and each fighter's choice. Reads: traits (bold, coward), skill, morale (mood), weapon and armour held, the Militia law, wounds. Gives: `fight.*` lines that each cite the choice's reasons; wounds to `health`; a coward's flight to tales. Trades: the armourer at the smithy (helm, mail, shield) and the bowyer-fletcher (bow, arrows) as content rows (V-076). Lever reused: none new; Militia law is Slice 3's. Fact home: content `fight.json` (reach, damage, armour cuts). Fails: no weapons, so fists and tools; a band too small to win flees. Test: a sample fight's ledger names every choice's reasons; no child is ever a side.
- **Defence (Slice 3).** Owns: the Militia law (None, the willing, every able grown-up), the alarm bell (a lever with a minute stamp, like the others), the safe zone (a room or house the player names), guard posts and weapon racks (built works), walls, gates, traps and watch posts (Build sheet asks; colonists site them, V-049). Reads: who is grown and able, the law. Gives: on the bell, non-militia walk to the safe zone, children first; militia take arms from the nearest rack. Fails: no safe zone named means people run home. Test: ringing the bell sends non-militia to the safe zone with no individual order (P8.2).
- **The storyteller (Slice 4).** Owns: the odds of each threat kind a day, from content weights (`storyteller.json`), wealth (stock value), people, defences built and days since the last death or loss. A death lowers the odds for a while (a breather), and odds rise slowly back. Each valley's temper comes from its region (a border valley with hostile neighbours, a dragon's region). Reads: colony, store, region, the ledger's last loss. Gives: nothing but odds; each threat's own system makes it happen and cites its cause; skip-ahead stops on a threat's first line. Takes over the turning points' draw (V-266) so there is one pacing dial. Fails: a poor, quiet valley sees little, which is a story. Test: a rates table across six seeds; no threat line without a cause.
- **Raids and sieges (Slice 5).** Owns: a raid party (neighbour, reason, size, aim) and a siege camp. Reads: the neighbour's record (war, feud, hunger, a slight from the reeve's road, V-031), the storyteller's odds, the colony's wealth. Gives: a warning when a watch post or a scout sees them; demands (goods, beasts, tribute); a fight; a camp outside for days; a peace, a payment or a rout, each a line and a tale. Fails: a valley at peace with every neighbour is never raided. Test: every raid's first line cites the neighbour's record.
- **Fire, outbreak, famine (Slice 6).** Fire: a table of material by weather (thatch, timber, wattle burn; stone, slate, earth do not; rain and snow slow it), spread tile to tile from a spark (a hearth left, a smithy, lightning, a raider's torch); people fight it with water if the bell is rung. Outbreak: the sickness already in `care`, now able to run through a crowded house or a fouled well; it names its first sick. Famine: hunger turned grave after the hunger trouble, with deaths of the weakest grown first; never with food in the store. Test: the fire table, and a full store never starves.
- **Below (Slice 7).** Cave beasts on level -4 (afanc in flooded caves, twrch, cave-bear) and the old dead; a breach only where a tunnel opened a cave (V-193); "something old" wakes only on level -4. The restless-dead host per the answer to q5. Test: no breach on a map whose mines never opened a cave.
- **Magic in the fight (Slice 8).** Per the answer to q3. Fighting spells cast only by a Gifted who chose to fight; each seen and told (fear and gratitude by people, V-334); an overcast in a fight tolls as any overcast (feeds the burnt-out).
- **Dragons (Slice 9).** One named dragon from the world's record, with a lair beyond the valley; it asks tribute by the colony's wealth, takes beasts when unpaid, may burn, and a bounty can draw a hero stranger (asks). Test: a region with no dragon never meets one.
- **Legends (Slice 11).** Annals show a drifted tale beside the truth; a life page for each notable dead (their lines in order); colonists carve or paint big events on the hall wall (`marks` grows a wall kind; marks age and revive tales, V-140). Test: every annal line links to its events.

## 3. Everyday spells (Morgan's card, V-373): the options on the round

Trace (V-373): a taught Gifted of water, air, life or mind casts 0 to 9 times a year, because each school's spell answers one rare moment. Each option below answers a need found most days. Numbers in the mock-up, not here.

| School | Recommended | Else | Else |
| --- | --- | --- | --- |
| Water | Keep it fresh: at the store, larder or kitchen they slow spoiling for a day (`keep` rate), all year | Water the rows: in a dry week a field row they pass does not wither | Draw the well: their house's water is fetched without a walk |
| Air | Drying wind: cut hay, wood, washing or wool caught wet dries in an hour, all year | Fan the fire: at the forge, kiln or smelter, less charcoal or a step finer piece | Ear on the wind: hears what comes (a beast, raiders) a day early |
| Life | Green hand: a field row, herb bed or beast they pass thrives (a day ahead; a ewe lambs safe) | Ease the ache: a tired worker beside them gets rest back | Safe birth: mother and child do better at a birth they attend |
| Mind | Settle a quarrel: a fresh grudge between two near them softens, so fewer blows and avengers; feared as meddling with minds | Sound sleep: a troubled sleeper in their house wakes rested | Quick learning: a pupil beside them learns faster |

Assumptions to check in Slice 1's mock-up: the keep rate can be slowed per store; cut hay and wood can be caught wet; a grudge memory has a weight a spell can lower (`self` `blows.ts`).

## 4. Open items carried here

- **Ambitions failed in life 51%** (band 23 to 43%; V-372 measured it, not a magic change). Tuned once at Phase 8's balance, after threats change it (q10).
- **The weather-caller** never seen in the 63 valley-years of the Phase 7 review and fix runs (needs a drought with a taught water or air Gifted). Re-measured at balance; Slice 1's spells raise how many are taught and casting.
- **Witch-hunt, tight-fisted, emptying and feud towns** never or once seen (DARK_REVIEW §8). Raids, famine and outbreaks add deaths, strangers and fear; re-measured at balance, tuned only if still unseen.
- **Art.** Stand-ins first. PixelLab is expired (0 of 2,000, 2026-12-19); renewal needs Morgan (money). V-372: renew once Phase 8's art is known and run one pass for Phases 7 and 8. Phase 7 is about 40 generations (estimate). Phase 8's list (estimate, from the slices): weapons, armour, bow (about 8 sprites), raiders and a camp (about 6), four cave beasts and the dead (about 8), a dragon (about 4), walls, gate, trap, watch post, bell, rack (about 10), fire (about 4): about 40 sprites, about 120 generations at three tries each. Slice 10 writes the real list and a cost card goes to Morgan then.
- **Speed.** Towns of 30 to 42 run 10 to 24 minutes a game year headless (PHASE_7_REVIEW §3, DARK_REVIEW §8); fights add minute work. Slice 12 is a speed pass before balance; a fight runs minute by minute only while it lasts.

## 5. Order and why

Everyday spells first (small, finishes Phase 7's aim, no new system). The fight before everything that fights. Levers before raids so the player has a bell when the first raid comes. The storyteller before raids so raids come through one dial. Fire and famine need no fight, so they can run beside Slice 5. Below and magic in the fight need the fight. Dragons last of the threats (rarest). Screens after the engine slices they show. Speed pass, then balance.

## 6. Answers

Not yet answered.
