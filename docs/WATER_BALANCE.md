# Water and weather balance (6F Slice 9)

Detail for the balance slice of `docs/phases/PHASE_6F.md`. The checks are spec form q2 (V-272, `docs/WATER_AND_WEATHER.md`). Decision row: V-312.

## The mock-up (2026-12-14)

Round `questions-6f-s9-1` on the form inbox (https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv), page https://claude.ai/artifact/8QkrbB5isGW57TjhQ2WXaY. Source, run scripts and data: `/mnt/project-files/vulcan/6f-s9-mockup/` (`run.mjs` and `ten.mjs` colony years, `wx.mjs` weather only, `gen.py` page, `form.py` round, `numbers.json`).

Measured on main `759803d` (before 6F S7 part 1 and S6 part 3): ten years of weather only on six picker valleys, and full colonies run side by side for about 45 minutes, time-boxed (Anvil 8 years, Glen 5, Ledger 4, Smoke, Tallow and Crow 3). A colony year took 2 to 27 minutes here, slower as it grows.

| Valley | Kinds, 10 yrs | Commonest | Days water stood in a home | Drought rows lost | Mine floods | Long wet spells, 10 yrs (10+ / 14+ days) |
| --- | --- | --- | --- | --- | --- | --- |
| Anvil | 6 | gale / lightning | 0 (1 flood) | 0 (2 droughts) | 13 in 8 yrs | 16 / 2 |
| Smoke | 7 | flood | 9 (7 floods) | 0 (1) | 5 in 3 | 17 / 7 |
| Tallow | 7 | flood | 0 (6 floods) | 0 (2) | 0 | 19 / 4 |
| Ledger | 5 | gale | 0 | 0 (4) | 2 in 4 | 5 / 2 |
| Crow | 7 | gale | 0 (1 flood) | 0 (2) | 4 in 3 | 14 / 5 |
| Glen | 5 | gale | 0 | 0 (3) | 6 in 5 | 8 / 2 |

- **The four checks:** two kinds of hard weather everywhere, met; a flood reaches homes on two, missed (Smoke only); a drought costs a harvest on two, missed (no row lost: farmers carried water to every far row); the commonest differs on three, only just (gale, flood, Anvil's tie).
- **Other findings:** no field drowned in any run; no marsh drained (Anvil and Tallow refuse by their law, Smoke's marsh is under 12 tiles); one plot levelled (Anvil year 6); one cave-in (Glen year 4, props rotted, no logs); Anvil 120 field washings and 4 fields terraced in 8 years.
- **Bug, its own fix (not balance):** 46 of 51 deaths were "Drowned when the rotten river ice gave way" (`people/ice.ts`, V-297); Tallow lost 10 in 45 days. Spec form q3 says drowning is rare. The balance build counts deaths only after that fix.

## Answers (recommendations, V-312)

- **q1 Drought:** in a drought each trip from a well or stream carries half as much water, so big or far fields lose rows unless a ditch reaches them (new rule).
- **q2 Floods:** after a flood leaves silt, the next new field prefers silted ground, so some years the river takes the crop (new rule); check q2's second line becomes "a flood reaches homes or fields on at least two".
- **q3 Mine floods:** `under.flood.rain` 10 to 14 wet days running.
- **q4 Drains:** `shape.drain.least` 12 to 6 tiles.
- **q5 Gales:** `storms.gale.chance` 0.3 to 0.2 (amends V-283).
- **Defaults kept:** cave-ins, washing and terraces, levelling as built; ten years of weather on six valleys plus as many colony years as fit in 90 minutes a valley; 6U's sameness check beside; the same build ends with the 6F `phase-review`.

## As built (V-317)

- **q1:** a trip from the water in a drought waters `storms.drought.carry` (0.5) of a pail's rows: 2 rows, not 4 (`land/water-fields.ts` `pailOf`); the line taking it up says so and cites the drought (`work.tookUpWateringDrought`).
- **q1 tuning:** unwatered rows now wither `storms.drought.wither` 7 days into a drought (was 14). Ten years of weather on six valleys gave 25 droughts, only 2 of them long enough for the old gate (35 dry days); 5, on four valleys, reach the new one (28).
- **q2:** a field block scores `field.weigh.silt` (20) per tile a flood silted (`build/fieldsite.ts`), about a fifth of a tile nearer the green each; the siting line names the silt.
- **q3 to q5:** `under.flood.rain` 14, `shape.drain.least` 6, `storms.gale.chance` 0.2, as answered.

## Measured after the build (main `2a572f8` plus this slice)

Weather only, ten years, six valleys: kinds 5 to 7 each; commonest lightning (Anvil), flood (Smoke, Tallow), drought (Ledger), gale (Crow), rockfall (Glen): five leaders, met. Colonies cut at 90 minutes (Ledger 5 years, Tallow and Glen 4, Smoke 3); data `/mnt/project-files/vulcan/6f-s9-build/`.

| Valley | Floods | Homes flooded | Rows drowned | Fields on silt | Droughts (days) | Rows withered | Mine floods | Deaths |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ledger | 0 | 0 | 0 | 0 | 4 (21-47) | 0 | 1 | 0 |
| Smoke | 7 | 35 | 3 | 3 | 1 (41) | 0 | 3 | 0 |
| Tallow | 7 | 0 | 0 | 0 | 2 | 0 | 0 | 1 (a burn) |
| Glen | 0 | 0 | 0 | 0 | 2 | 0 | 1 | 1 (flux) |

- **Still missed:** a flood reaching homes or fields (Smoke only; Tallow's 7 floods stayed off its fields and homes) and a drought costing rows (none withered). Ledger's 47-day drought, probed day by day: its 30-tile field had 13 parched rows nobody watered for 9 days (farmers were reaping), then was reaped one day before the rows would have withered. Unwatered rows still lose yield each dry day.
- No death came from water or weather. Mine floods fell (Anvil had 13 in 8 years before). No marsh drained (each refused by its law); no cave-in.
- These two go to the 6F phase review with the 6U numbers, not more tuning here (time box spent).
