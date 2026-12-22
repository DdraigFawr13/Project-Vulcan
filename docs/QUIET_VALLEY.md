# Quiet the valley (Phase 8P Slice 1)

Detail for Slice 1 of `docs/phases/PHASE_8P.md`. This file holds the mock-up's measurements, the answers (V-391) and the defaults the build keeps.

## Mock-up (2026-12-22)

Round `questions-p8p-s1-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/HLwMEJDjSvzQx7mZ1xnnSG (need tags on the faces, three hard days folded, the Stops sheet with a fourth setting, tools on Stock, the numbers below). Recommendations taken as answers (Morgan 2026-12-14, "Continue with your recommendations" on mock-up rounds); the round stays open for vetoes.

- **Measured (main `3f83cec`, one 336-day run each, no input after day 1; scratch runners and data in the project files `vulcan/p8p-s1-mockup/`):** alerts (every line `notable` passes) in year 1: Smoke 2 401, Smoke 2 at harsh laws (PLAY_PASS's set) 2,828, Tallow 1 293, Anvil 1 218. Commonest: `need.low` 172, 462, 128, 76; `mood.changed` 51, 433, 1, 3; `tool.broke` 26, 14, 20, 17; `law.answered` 21, 242, 13, 0; `law.keptCustom` 0, 1,260, 0, 0; Building and works plus Seasons, weather and firsts 110, 120, 106, 129. Factions 4, 44, 3, 0.
- **Estimate with the answers (the same runs' lines replayed through the rules; nothing built):** about 72, 275, 45 and 19. Deaths, attacks and food lines kept: 3, 9, 0 and 1, all of them. Days 289 to 291 on Smoke: 46 alerts today, 9 after.
- **Mood word:** on days a third or more were sick or hurt it read Content on 26 of 28 such days (Smoke), 18 of 18 (Anvil), 29 of 128 (Smoke harsh).
- **Words:** `law.answered` and `colony.faction` put `days` after "refuses", "keeps" and "against": "refuses keep a watch on strange folk", "against along the lanes", "refuses to bend the land to their needs" (strange-ways, town-ways, land).

## Answers (V-391; recommendations)

- **q1 Quiet:** a fourth stop setting, Quiet: in the ledger and chronicle, no alert. Building and works, and Seasons, weather and firsts, start on Quiet; the player can set them back. Lines in them that mean risk move kind first (defaults).
- **q2 Low needs:** food, water, warmth or rest under its line a whole day, or any of them while the person is sick or hurt, alerts, folded to one line a day ("Cold a whole day: Rurikin, Brokin and Modin."). Recreation, beauty and privacy never alert. A face shows a tag with the worst of the four: paper while fleeting, amber once it alerts. The low line itself stays in the ledger.
- **q3 Mood:** a fall to Miserable alerts, once until the person is back to Steady, folded to one line a day; other falls are ledger lines, shown by the rings.
- **q4 Mood word:** each sick or hurt person counts as no better than the top of Low in the colony's mean, and "Sick or hurt" heads its causes.
- **q5 Done when:** year 1 at default laws: Smoke 2 at most 80, Tallow 1 at most 60; Smoke 2 at harsh laws at most 300; no death, attack or food alert lost; the same seed's chronicle unchanged.

## Defaults (the round's veto list; blank means each stands)

- A refusal of a law setting alerts the first time a person refuses it, not again until the law changes (wavering between grumbling and refusing does not re-tell); refusals the same day fold into one line naming who, each one's reasons under "why?". `law.keptCustom` writes a ledger line, no alert.
- A faction that broke up cannot form against the same law for 84 days (9 of 44 under harsh laws did).
- A moot protest alerts once a season per law (48 to 6 under harsh laws).
- `fire.noFloor` and `fire.stoked` move to Moods and needs and fold to one line a day.
- `tool.broke` writes a ledger line, no alert; Stock shows what broke this season and warns when the last of a kind is gone; `tool.lastBroke` moves to Dangers and still alerts.
- A theft nobody saw (`defy.took`) writes a ledger line, no alert; it alerts when caught.
- Lines naming a refused or opposed strange-ways, town-ways or land setting use a short name of their own ("the watch on strange folk", "building along the lanes", "to bend the land"); the Laws sheet's `say` sentences keep `days`.
- What alerts and what the recaps keep (`annals/collect.ts`) become two lists; the recaps keep today's.
- With four plates, each Stops row puts its words above them; every plate stays 44 px tall.
- Moved so nothing risky goes quiet: to Dangers `mine.flooded`, `mine.floodedGround`, `mine.badAir`, `tool.lastBroke`, `weather.snowedIn`, `flock.cullEarly`, `teach.lost`; to Quarrels `dark.foretold`, `rite.raised`, `rite.deadWarned`, `rite.deadCast`; to Comings and goings `rite.feyTaken`, `rite.feyHome`, `rite.feyNever`; to Turning points `town.fell`.
