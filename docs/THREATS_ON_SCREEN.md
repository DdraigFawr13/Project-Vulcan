# Threats on screen (Phase 8 Slice 10)

Detail for Slice 10 of `docs/phases/PHASE_8.md`. The look is `docs/UI_STYLE.md`; what each danger does is `docs/RAIDS.md` (V-432), `docs/FIRE_AND_FAMINE.md` (V-435, V-438), `docs/BELOW.md` (V-434), `docs/MAGIC_IN_THE_FIGHT.md` (V-436) and `docs/DRAGONS.md` (V-439). This file holds the mock-up's measurements and answers (V-440).

## Mock-up (2026-12-26)

Round `questions-p8-s10-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/81GSjZXTQcxmg7wCkmHiio (the danger line and its page, a staged raid and fire, and the page that says what came of it, drawn into the live game at 390 px). Recommendations taken for q1 to q4 and the defaults; the round stays open for vetoes. **q5 (paying for art) is open: it is money, so it waits for Morgan.** A fresh reviewer read the page: 17 findings, all taken as a change to the design, the page or its stated limits.

What the screen does today (main `7834d72`; scripts, data and pictures in the project files `vulcan/p8-s10-mockup/`):

- **Endings are not news.** `raid.took`, `raid.left`, `raid.fought`, `blaze.out`, `outbreak.over` and `famine.over` have no `notable` in `events.json`. After a staged raid the news still led with "Bell rung by Skafar: raiders of Azgahold coming in". `raid.took` can raise the `attack` card, only when a Militia plate would change something and its 84-day rest allows.
- **A raid's blows all fall in one tick** (`herding/raiders.ts` `fightRaiders`), a tenth of a second at 1×.
- A camp shows only if the map is moved to it; raid, fire and famine alerts have no Show, since `lines.ts` `whereOf` wants a person.
- The cards offer levers once (tribute, fire, outbreak, famine, attack); nothing leads back to them after.
- The plate marks everyone who answered the bell, those who will not strike included. Night raiders have no mark.

Three valleys, 1,008 days, settings left alone:

| | `anvil/1` | `smoke/2` | `tallow/1` |
| --- | --- | --- | --- |
| Raids | 0 | 0 | 0 |
| Fires, outbreaks, famines | 0, 1, 2 | 0, 0, 0 | 1, 0, 0 |
| Wolf attacks | 2 | 3 | 0 |
| Outlaw thefts at night | 24 | 0 | 20 |
| Endings, told in the news | 3, 0 | 0, 0 | 1, 0 |
| Days a danger line would stand | 158 | 3 | 1 |

**For the balance slice: raids fell from 6 to 0 on these seeds** (`docs/MAGIC_IN_THE_FIGHT.md`, main `c5e8656`). `story/system.ts` `draw` divides the open kinds' weight by all kinds' weight. Raid was the only kind (share 1); with fire and outbreak added (V-435, V-438) and their causes not standing, a raid's share is 3 of 7. The rest is chance.

## Answers (V-440; recommendations, q5 open)

- **q1 The danger line:** an ember patch, 44 px high, third line under the weather, up while a danger lasts: "!" and its words, "6 days left" when the end is known, "day 9" when it is not. Gravest first, then "+1": a fight or raiders coming in, fire, the dead or a beast out, a camp, a dragon, an outbreak, a famine, signs below. Too long, it drops the place, then the days (cap 366 px; "Raiders of Gleann Dubhaich camp north-west · 6 days left · +1" wrapped). When the danger is off the view, a round ember patch at that edge, 44 px or more, shows its sign and points; a tap moves the view, which never moves by itself.
- **q2 Watching a fight:** a raid's rounds fall one a game minute, and play slows to about 1 game minute a second while blows fall. Any speed button overrides; never in a jump. Slowing is not a stop, so V-432's two stops stand.
- **q3 The end:** the line turns brown, without the "!", and reads "Over: the raid from Azgahold" until opened, through jumps too. No new stop; the `attack` card stays as it is. The ending is a note in the news, and takes the lead from its own beginning.
- **q4 What might have helped:** at most two true facts of that day, each with its lever ("No guard post stands, and none is built while the Militia law is None"). Never a claim that the valley would have won; when nothing would have changed, it says so.
- **q5 Art, OPEN:** recommended: one month of PixelLab, at most $15, once Slices 7 to 10 are built. The build does not wait for it.

**A danger's page** is one shape for every kind, a tall page (not a tapped thing's 40% sheet), grown from the raiders' page. While it lasts: doing now, what they want, why (with "why?"), kin, then "What we can do": up to three rows, each a lever that exists, its setting now, and a tap to it. After: what was lost, who stood, who did not and why, their hurt, what else (a torch), what might have helped.

| Danger | Rows |
| --- | --- |
| Raiders | Tribute law, Militia law, bell |
| Fire | bell, Hearths law |
| Wolves | bell, Militia law, safe place |
| Outbreak | Sickness law |
| Famine | Rations law, long work days |
| Below (V-434) | Caves order, bell, Militia law |
| The dead (V-434) | The dead law, bell, Militia law |
| Dragon (V-439) | its card's three answers |

## Defaults (the round's veto list; blank means each stands)

- A danger longer than two weeks shrinks to a round "!" that opens its page (Anvil's second famine ran 97 days).
- Valley page row "Dangers": what stands now, who keeps arms, the defences, every past danger with its end. Outlaws' camps and thefts go there, not on the line.
- The red point over every raider and beast in sight, night raiders too; a hollow plate over those who came but will not strike.
- Outbreak and famine have no mark on the map.
- Spells by shape, not colour alone: a streak (Flame lash), a sheen (Slick ground), a ring of clods (Grip of the earth), arcs (Buffet), a closing stitch (Staunch), a wavering ring (Falter).
- Reduced motion: nothing pulses. No lever moves or targets one person (V-015, V-041).

## Art list for the PixelLab pass (51 drawings; counts and tries are estimates)

| Set | Drawings | Today |
| --- | --- | --- |
| War helm, round shield, mail shirt, hunting bow, bone arrows, iron arrows | 6 | script |
| Guard post, watch post, weapon rack, stake fence, fence gate, pit trap | 6 | script |
| Raiders' tent, raiders' gear | 2 | code |
| Flames, burnt-out house | 2 | code |
| Giant spider, great boar, afanc, walking dead, old bones | 5 | none |
| Dragon: greedy, wrathful, slumbering | 3 | mock-up script |
| Signs for the line: raiders, fire, wolves, outbreak, famine, below, the dead, dragon | 8 | none |
| Fighting spells | 6 | none |
| Phase 7: still, aura stone, three draughts, eight map signs | 13 | script and code |

At three tries each, 153 generations; facings and steps for beasts, raiders and the dead may take it to 300. A month gives 2,000. Balance on 2026-12-26: USD 0, subscription expired. Price seen on two listing sites, $12 and $10 a month; not confirmed with PixelLab.

## For the build

- UI plus one engine change (rounds over minutes); split them if over 1,200 lines (VR-58). Rounds over minutes change outcomes only by who can arrive or run between rounds: measure before and after on staged raids.
- The Slice 7 to 9 rows wait for those builds; the line and page take a kind as data, so each adds an entry.
- The mock-up raid to repeat: `smoke/2`, Militia Every able, Tribute Refuse, `showRaid` at about tick 161922 after four months; three kin will not strike, Kolbur stands alone, a torch burns a roof.
- Row sentences use the reading face, not the display face.
- Test: each ending is told once; a jump over an ending leaves "Over"; the line's order; every fact under "might have helped" was true that day; no row names a lever that does not exist; 390 px with the longest place name.
- Guesses to tune: 1 game minute a second, two weeks, two facts.

## Build, fights by the minute (2026-12-27, V-445)

Every fight of rounds (raiders, beasts from below, the walking dead, a dragon) stands face to face for one game minute and then fights a round a minute (engine herding `rounds.ts`, a `bout` row until it is told). The clock runs at 1 game minute a second while one is on (worker `pace.ts` `watchBlows`); a speed pressed meanwhile overrides it for that fight, a pause does not, and a jump runs through it.

Before is main `7de879b`, after is this build; the same dice, each fight compared word for word:

| Staged | Fights | Differ | Valley won, before and after | Rounds a fight |
| --- | --- | --- | --- | --- |
| Fights by themselves: each spell, 3 to 6 who stand, raiders, the dead, a dragon | 240 | 0 | 37 of 240 | |
| Raids in `smoke/2` and `tallow/1`, days 90 to 170, all made to stand | 60 | 0 | 56 of 60 | 1.68, most 6 |
| The same raids, everyone's own courage | 60 | 0 | 51 of 60 | 1.78, most 6 |

- Staged: the raid (`showRaid`), Militia Every able, Tribute Refuse, a spear each, nobody the raiders' kin. Anvil's hungry raiders come at 02:00 and were seen by nobody, so they are not in the table.
- In these raids nobody came up during a fight, so arrivals changed nothing here; they can only add to the valley's side.
- **Most fights are short:** at 1 game minute a second the blows take about 2 s.
- Saves from before still open (tried with a day-130 save of main): only a table was added.

## Build, the history of dangers (2026-12-27, V-447)

- **Engine `danger`** (last system, every minute): a `danger` row per danger and the lines told of it (`dangerTold`), kept whole after their days are sealed, for the last 40. Kinds are data (`kinds.ts`). It writes no line and draws no lot: 77 days of `smoke/2` gave the same ledger with and without it. The day kept is the last its foes came in before a loss. Cost: 1.5 µs a tick.
- **What the page is built from** (worker `dangerview.ts`, `dangerpage.ts`, `dangerlevers.ts`): the line's words and order, the rows, the levers with their settings now, and after the end at most two facts of that day.
- **"What might have helped" shows only after a real loss** (a death, goods or a payment, beasts, a roof, a bite), read from the lines told, never from how it ended.
- **Endings are notable.** The content check wants a stop kind for every notable line, so they have one, "Dangers over", a Note by default: nothing new stops play.
- Wolves that went for nobody are no danger past.
- Saves from before do not open: the content changed.

## Build, on screen (2026-12-27, V-448)

- **The line** (ui `dangerline.ts`): words fitted by measuring them, dropping the place, then the days. Which ends were read is kept while the tab is open: after a reload or a load, what was already over is no news.
- **The pointer** (render `offview.ts`): it stands on the line from the clear view's middle to the place, clear of the bar and of the book, bell and map.
- **A danger's page** (ui `dangersheet.ts`) follows play while it is open. The list opens from "Dangers" on the Valley page.
- **On the map** (render `fightmarks.ts`, `spellmarks.ts`): a point over every foe abroad, a hollow plate over who came but will not strike, six spell shapes. All stand-ins, drawn in code; the pay question (q5) is still open.
- While a line is up, the weather and mood words take their 44 px upward, over the date.
