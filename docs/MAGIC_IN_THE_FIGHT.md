# Magic in the fight (Phase 8 Slice 8)

Detail for Slice 8 of `docs/phases/PHASE_8.md`; the design is `docs/THREATS.md` section 2 "Magic in the fight" (V-374). The fight is `docs/THE_FIGHT.md` (V-376) and `docs/RAIDS.md` (V-432); spells, overcasts and burn-out are `docs/SPELLS_AT_WORK.md` (V-332); who sees magic and what they feel is `docs/MAGIC_SEEN.md` (V-334). This file holds the mock-up's measurements and answers (V-436).

## Mock-up (2026-12-26)

Round `questions-p8-s8-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/FiLNGsZmujobwdaLyubakc (a staged fight, the proposed card drawn into the live game at 390 px, the odds, sample lines, a three-valley table). Recommendations taken as answers (Morgan's standing choice for mock-up rounds, 2026-11-28); Morgan approved every one on 2026-12-26 ("I approve all as recommended") and the round is closed. A fresh reviewer read the page: 12 findings, all taken as a change to the design, the page or its stated limits.

- **Measured** (main `c5e8656`, settings left alone, 1,008 days each; runner and data in the project files `vulcan/p8-s8-mockup/`):

| | `anvil/1` | `smoke/2` | `tallow/1` |
| --- | --- | --- | --- |
| Living at the end, mostly | 22, Ghor (honoured) | 19, Dvergar (wary) | 11, Skarn (wary) |
| Strange ways | Welcome | Watch | Watch |
| Gifted over the run | 2 mind, 1 earth | none | 2 life |
| Taught | none | none | both, from day 448 and 472 |
| Raids | 3, by night, nobody saw | 3, all paid under Haggle | none |
| Wolf attacks | 6 | 4 | 1 |

- No raid was fought in any of them, so at default levers wolves are the usual fight. On day 920 in Tallow both taught Gifted stood with two others against the pack; all four broke, outnumbered two to one.
- Anvil's three Gifted each had their one outburst within 33 to 158 days of arriving.
- **Content today:** `gift.json` `learn.never` bars every spell of kind `damage`. Flame lash (power 4) is the only one within an ordinary Gifted's power (3 to 6); fire burst is 8, the rest 13; life has none.
- **Estimated** (a script replaying the raid fight's content numbers, `data/est2.py`, 8,000 fights a figure; 8 raiders, spears on both sides, strike chance 45, one rested Gifted among those standing; the range runs over the six gifts). Fights won in 100:

| Stand | No magic | Held back (Watch) | From round 1 (Welcome) | With one reach, either law |
| --- | --- | --- | --- | --- |
| 2 | 0 | 1 to 2 | 1 to 3 | 9 to 28 |
| 3 | 4 | 6 to 9 | 9 to 16 | 16 to 32 |
| 4 | 16 | 20 to 24 | 27 to 39 | 40 to 60 |
| 5 | 35 | 42 to 45 | 50 to 64 | 53 to 72 |
| 6 | 56 | 62 to 66 | 68 to 80 | 74 to 87 |

- Casting in place of a blow made water, air and life worse than a plain spear, so the spell comes beside the blow.

## Answers (V-436; recommendations)

- **q1 What magic does:** each school its own small spell, about power 4, cast at the start of a round beside the Gifted's own blow, costing rest. Fire, Flame lash (exists): a burn from a few steps off. Water, Slick ground: two foes can't strike that round. Earth, Grip of the earth: one try in three holds a foe out of the fight. Air, Buffet: foes' blows land half as often that round. Life, Staunch: one beside them who would break from a deep wound does not. Mind, Falter: one try in three a foe runs; all who see it are uneasy (as V-375 q3).
- **q2 When:** only once they chose to stand. Under Welcome, from the first round if their magic has been seen before. Otherwise (Watch, Drive out, or never seen) they hold back until someone beside them is hurt, which is Watch's own exception (`hard.life`), so Watch's moot never hears it. The price of Welcome: anyone who fears that person's magic (`fearsOf`) is less willing to stand beside them, a new reason in `courage.ts`.
- **q3 Reaching too far:** once a fight, when half of those standing have broken or kin or a close friend is down. It borrows the school's great force: about half the foes still up run; the outburst's harm falls on the valley's own things near by, never people; it costs an overcast's rest and always tolls the burnt-out. Amends V-332 (1 in 10) for fights only. A tired Gifted casts no small spell but may still reach.
- **q4 The untaught:** someone struck down beside them may set off the outburst, once a fight, even if they had one before (amends "once a life" for fights only). It now turns some raiders too.
- **q5 Afterwards:** a card the first time a Gifted is seen fighting with magic and the valley is split between fear and regard: Strange ways to Welcome, to Drive out (Watch in place of whichever already stands), or Say nothing. Each act names who would go along and its price (V-429, V-430).

## Defaults (the round's veto list; blank means each stands)

- A known fighting spell counts as a weapon in hand; nobody is made to stand (V-041).
- Hard limit (V-250 q6): no child casts in a fight or is hurt by a spell.
- Never on kin, in a brawl, or on their own side. Raiders have no Gifted of their own.
- Learned as any spell (teacher, book, hedge-witch); a taught newcomer may know one. Great spells stay out of an ordinary Gifted's reach except by q3.
- Against a wolf or a lone outlaw a small spell is one extra try to drive it off; no reaching.
- Fire may light dry thatch near by (Slice 6's table), never a house with someone in it. Beasts from below fear fire; the walking dead are laid down by it (V-434).
- Told inside the fight's own line, no extra alert. Those who fought beside the Gifted think a little better of them.
- Older saves don't open.

## For the build

- Five new `abilities.json` entries (water, earth, air, life, mind) and a change to `learn.never`: name the great spells, not the kind, so the ordinary five and Flame lash can be learned. Only `power` is checked when learning today.
- `gift/cast.ts` looks hourly for needs; the fight runs by rounds inside a minute, so it asks the gift for a cast (herding calls gift, check boundaries). Every cast still goes through `mayCast` and `seeCast`, and spends the tier's daily casts (5).
- Three fights to wire: `herding/raiders.ts` (rounds, all of the above), `fight.ts` (wolf: one target, ends at a hit) and `raid.ts` (one outlaw). A pack that breaks people before any bite never reaches a round.
- Under Drive out the moot already casts out a Gifted once half the grown-ups fear them (`dark/gifted.ts`); no new punishment.
- Rare on purpose, so test it by staging: a raid by test mode (`showRaid`), Tribute at Refuse, Militia at Every able and a taught Gifted. The raids build noted that night raids go unseen without a guard post.
- Spell strengths, the one in three, the courage penalty, the rest and the share turned are guesses to tune.
- The map already shows a gold glint on a caster and a ring round a fight. The spell's own light is Slice 10's art.
- `src/engine/gift/MODULE.md` is near its size cap; put new parts in their own file.

## Build (V-443, 2026-12-26)

Who may cast and what it costs is gift `fight.ts`; what a spell does to the foe is herding `magic.ts`; numbers and words are `fight.json` `magic`. Built as the answers and defaults above, with these points settled in the build:

- **Out of the fight, not dead:** a foe that magic drives off or holds fast counts as gone when a side breaks, but it takes nothing from the store and, among the walking dead, is not laid for good. Only fire lays one.
- **Beasts from below** flee fire. A great beast is harder to hold.
- **Reaching** comes at the end of a round, once a fight for the side. It turns half the foes, an odd one by a coin. Two gifts let loose in one fight never fall on the same house or field.
- **Told once:** one `gift.seen` a caster a fight, for the reach if they reached.
- **The card** comes the first time, within 28 days of the fight, that at least one grown-up fears the caster and one thinks well of them.
- **Not built:** real art and each spell's own shape (Slice 10).

**Odds**, staged with the real engine: 400 fights a cell, eight spear raiders, one Gifted among those who stand. Fights won in 100, lowest to highest of the six schools:

| Standing | No magic | Taught, Watch | Taught, Welcome | Untaught |
| --- | --- | --- | --- | --- |
| 2 | 1 | 18-20 | 15-31 | 8 |
| 3 | 4 | 19-26 | 20-37 | 14 |
| 4 | 12 | 42-52 | 43-64 | 24 |
| 5 | 34 | 54-59 | 59-69 | 50 |

**Staged raids** in the three valleys as they stood on day 300. Staged: the raid (`showRaid`), Tribute at Refuse, Militia at Every able, a spear each and one grown-up made a Gifted. In Tallow nobody was left the raiders' own kin. Fights held of those tried, over all six schools and four dice:

| | `anvil/1`, Ghor, 7 raiders | `smoke/2`, Dvergar, 5 | `tallow/1`, Skarn, 4 |
| --- | --- | --- | --- |
| No magic | 0 of 4, nobody stood | 1 of 4, 2 deaths | 4 of 4, 4 deaths |
| Taught, Welcome | 19 of 24 | 4 of 24 | 23 of 24 |
| Taught, Watch | 21 of 24 | 14 of 24 | 24 of 24 |
| Untaught | 0 of 8, nobody stood | 2 of 8 | 8 of 8 |
| Reached (Welcome, Watch) | 5, 4 | 4, 16 | 9, 11 |

- Nobody died in any staged raid with a Gifted in it.
- A known spell counts as a weapon, which is why someone stood in Anvil at all.
- In a wary valley Welcome costs those who would stand: Smoke held 4 of 24 against 14 under Watch.
- Tallow's Gifted cast no small spell: worn out by the hour of the raid, they could only reach.
- **Left alone** for 300 days, the three valleys had no raid and one Gifted between them, untaught. No run beside `main` was made.

**For the balance slice:** raids and taught Gifted are both rare, so magic in a fight will be too. The card never came in a staged raid, since each valley is nearly one people; it needs a mixed one. Welcome in a wary valley may cost too much.

Runner and data are in the project files `vulcan/p8-s8-build/`. Saves from before do not open.
