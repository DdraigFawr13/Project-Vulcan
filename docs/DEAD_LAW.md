# The dead law and marks on the land (6E Slice 7)

Detail for Slice 7 of `docs/phases/PHASE_6E.md`; the design is `docs/DARK_PATHS.md` "The dead law and marks (Slice 7)", and the grave-robber moved here from Slice 6 (V-321 q4, `docs/TOWN_PATHS.md`). This file holds the mock-up's measurements and answers (V-327).

## Mock-up (2026-12-14)

Round `questions-6e-s7-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/36rAw7MWiuJjwWUxBWR4B4. Every recommendation, no default vetoed: Morgan answered the round 2026-12-14 22:14 UTC ("Form done"); round closed. Source, runner and data: `/mnt/project-files/vulcan/p6e-s7-mockup/` (`data/run.mjs`, `gen.py`, `round.py`, `data/leans.json`, `data/goods.json`).

- **Measured (main `f2a155e`), levers left alone:** Anvil 3 years, Smoke 2, Tallow 3, Crow 2 (Crow's year 3 stopped unfinished; runs of about 45 minutes). Faiths: Anvil the Blood Moon (5) and the Ancestor Stones (2), Smoke the Ancestor Stones, Tallow the Hall, Crow the Wells.
- **Deaths:** 3 in 10 valley-years (Throkk of Anvil day 320, Donnchad of Crow day 82, Stena of Tallow day 793), all the bloody flux, each buried in the burial ground with a wooden marker. None held a tool at death (health returns tools to the cart); each held a tunic and a cloak, Stena also two skeps.
- **Marks:** besides those 3 graves, none: no hermit's cell, outlaw camp, cult's stone, ruin or hanging in any run.
- **Greedy and visions:** 12 different people opened a greedy path (the grave-robber's first test is not the limit; graves are); 7 began having visions and none led to a cult (as in Slice 6).
- **Not measured:** the spec's ten years on four valleys; big valleys run 10 minutes or more a year here.

## Answers (V-327)

- **q1 Faith leans: each faith's own entry.** Each faith leans for or against each setting with its own words, by devotion like any law (`law/faith.ts`), the way the river faiths lean on the Land law. The build makes that lean's line data per setting (today `faith.ts` writes "keeps the river holy" for every `faiths` lean). Proposed entries (+ for, - against): Wells Bury+ Burn-; Ancestor Stones Cairn+ Bury+ Burn-; Hall Cairn+ Burn+; Blood Moon Burn+ Bury-; Eternal Sky Burn+ Bury-; River Mothers Bury+; Grove Bury+ Burn-; Scales none; Mother Hills Cairn+ Bury+; Wild Hunt Burn+; Drowned Kings Cairn+; Sleepers Bury+ Burn-; Hearth Burn+; Moon Hag Burn+ Bury-.
- **q2 Grave goods by faith:** a tool of the dead's trade from the store (Hall, Blood Moon, Eternal Sky, Wild Hunt, Drowned Kings); their cloak and bread for the road (Wells, Ancestor Stones, River Mothers, Mother Hills, Sleepers, Hearth); two of the store's goods (Scales, Moon Hag); nothing (Grove).
- **q3 The gibbet:** after a hanging the body hangs on a gibbet on the green a season as a warning, then goes to the dead law; the empty gibbet stands a year. Those who pass feel dread and are slower to steal for a season; the hanged one's kin grieve again.
- **q4 Carved stones:** once a year, the year's most-told tale, if most grown-ups hold it and there is stone in the store, is carved on a stone (V-140).
- **q5 What a mark does:** once a season it brings back its tale to those who pass and a feeling by kind (dread at a gibbet, comfort at kin's grave or cairn, sorrow at a ruin); marks age and fall: gibbet a season hanged then a year, wooden marker ten years, cairn and carved stone for good (words wear), a cult's stone five years after the cult, a camp a season after, a cell five years after, a ruin until mended.
- **Defaults (veto list):** Bury stays the start; a child who dies is always buried, never gibbeted or robbed; Burn is a pyre of 4 logs by the burial ground (no grave, nothing to rob or raise), a cairn 6 stones over the grave (stands, too heavy to rob in a night), short of either they are buried with a line (amounts to tune); someone whose faith is against the setting will not help and buries their own kin their faith's way by night with a line, keepers grumble, nobody is heard for it; the grave-robber (greedy, owning little, a grave with goods) digs by night and sells to the pedlar's cart; a mourner finds a robbed grave, a robber seen is heard as a thief under the Punishment law and the mourner holds a grudge for life; Burn or a cairn ends the path; existing places (cult's stone, camp, cell, ruin, grave marker) become marks; built in one go, else the dead law and goods first, then the robber and marks; rare deaths go to the 6E balance check.

## Part 1 as built (V-335)

The dead law and grave goods; the gibbet, the grave-robber, carved stones and marks are part 2.

- **The law:** laws.json `dead` (Bury, the start; Burn; Raise a cairn), each setting's `rite`. Each faith's lean is its own `faiths` entry with its own `faithSay` words (the land law's river faiths moved to the same field; the content check refuses a lean with no words). The row on the Laws sheet is Slice 8 (V-329 q2); until then the law is set by `setLaw` only.
- **The rite (`care/rite.ts`):** a pyre takes 4 logs from the store and leaves no grave (the grave row stays, off the ground); a cairn takes 6 stones and has no wooden marker; short of either, the dead are buried with a line. A child is always buried. Someone who refuses the law takes up burying only their own kin (or any body once it has lain unburied a day), the way their faith leans to most (else Bury), with a line; "by night" and the keepers' grumble are left out.
- **Grave goods:** by the dead's faith (health.json `burial.goods`): the best tool in the store of the kind they worked most this last week, their cloak and a loaf (when the store has bread), two made goods from the store (the most plentiful kinds), or nothing; a line "laid with …", and the grave's `goods` and `worth` for the robber.
- **Measured (branch, 2 years each, the law set on day 60):** Anvil/1 under Burn: Gorek of the Ancestor Stones "grumbles at burning the dead: the Ancestor Stones holds burning the dead in horror", the Blood Moon four keep it "the Blood Moon takes its dead in fire"; Uzgoth (bitten, day 282) burned on a pyre with four mourners. Smoke/2 under a cairn: all five keep it ("the Ancestor Stones raises stones over its dead"); Modin (flux, day 167) laid under a cairn with his cloak; a faction against cairns formed on day 286 (now named The Open Grave). Tallow/1 under Bury: no death in 2 years. Runs 3.8 to 10.3 minutes.

## Part 2 as built (V-336)

The gibbet, the yearly carved stone and marks that bring tales back; the grave-robber is part 3.

- **The gibbet (`marks/gibbet.ts`):** the hanged hang on a gibbet on a free tile in rings round the green for a season (tales.json `marks.gibbet.hangs` 84 days), then are cut down and the dead law buries them; the empty gibbet stands a year more (`stands` 336), then comes down. A thief holding a fresh dread of it takes `slow` (2) times less often, for as long as the dread lasts (a season). Kin who pass grieve again.
- **The carved stone (`marks/stone.ts`):** on the year's last day at 17:00, the most-told story held by over half the living grown-ups, not carved before, is carved at its true words if the store holds 2 stone. One a year at most.
- **Passing a mark (`marks/pass.ts`):** once a season, an awake person within 2 tiles of a mark gets its tale back (refreshed, or learnt from the mark at its truth) and a feeling by kind: comfort at a kin's grave or cairn, dread at the gibbet, sorrow at a ruin; one `mark.passed` line each. Marks: a grave with a wooden marker, a cairn, a standing gibbet, a carved stone, a ruin.
- **Ageing:** a wooden marker falls ten years (3,360 days) after the burial; a cairn and a carved stone stand; a ruin until mended.
- **Left for later:** the cult's stone, the outlaw camp and the hermit's cell as marks once left; the refusers' burial by night and the keepers' grumble.
- **Measured (branch, 2 years each, no law set):** Anvil/1 carved Hrakmar's carved owl found 72 tiles north-west; Smoke/2 and Tallow/1 each carved a hall feast ("5 ate fare and loaves of bread together in the hall"): the feast is the tale most held, so 2 of 3 valleys carve one (left to the 6E balance check). 2 to 17 `mark.passed` lines a valley-year after the stone. Smoke's one grave (Modin, day 168) was passed 961 person-hours in 40 days but brought nothing back: his death was unwitnessed, so it has no tale, and he had no kin. No hanging in any run, so the gibbet was seen only in `marks.test.ts`.

