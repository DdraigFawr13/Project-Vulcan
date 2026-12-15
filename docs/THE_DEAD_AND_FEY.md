# The necromancer and the fey-touched (Phase 7 Slice 8)

Detail for Slice 8 of `docs/phases/PHASE_7.md`; the design is `docs/MAGIC.md` "The fey-touched" and "The necromancer" (V-320, spec q4: speaks and raises a few, the host waits for Phase 8), built on the gift (V-328), learning (V-336, V-339), spells and overcasting (V-332), magic seen (V-334), wards (V-343) and 6E's dead law, grave goods and grave-robber (V-327, V-335, V-340). This file holds the mock-up's measurements and answers (V-357).

## Mock-up (2026-12-15)

Round `questions-p7-s8-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/X9ur2pusL5LtCa7Lajpaj3 (a necromancer's person page and ledger drawn into the live game, Anvil, and a fey-touched's person page, Tallow, at 390 px). Recommendations taken as answers (Morgan 2026-12-14 21:29 UTC, "Continue with your recommendations"); the round stays open for vetoes. A fresh reviewer read the page: 3 major and 9 minor findings, 10 taken (the "why?" tap finding was rejected: the scene script measured every panel button at 44 px or more; the bundled options in q4 and q5 were kept, each states what the others drop). Source and data: `/mnt/project-files/vulcan/p7-s8-mockup/` (`data/run.mjs` the runner, `data/an.py`, `scenes.py` and `scene.cjs` the pictures, `qs.py`, `names.py`, `gen.py` and `body.html` the page, `round.py` the round).

- **Measured (main `89e0fda`, levers left alone; `anvil/1` 10 years, `smoke/2` 3.2, `tallow/1` 3.2, `crow/1` 3.8; the spec's ten years on six valleys was not reached, big valleys run 6+ minutes a valley-year):** deaths 8, 1, 0, 0. Anvil's 8 graves, 4 with goods, 2 of the dead children (Bolgar, flux, year 3; Grima, a bite, year 7); 3 grave-robbers opened in Anvil and 4 in Smoke, no grave robbed. Gifted of life or mind: none, none, 5 (Vigvald life 6 and Eirmund mind 4 untaught and living there; Hrakmar, Sigmund and Asgar taught strangers who left), 1 (Wulfnoth, mind 3, untaught). Old wood and deep lake from the green: Anvil 49/107, Smoke 60/64, Tallow 81/17, Crow 124/66 tiles. Grown-ups who averaged 8+ awake hours a season within 8 tiles of one after dark (20:00 to 05:00; not checked for being alone): 0, 0, 6, 0; 76 to 91% of all hours spent near them were at work. Strange ways set to Watch by Smoke and Tallow; never set in Anvil or Crow.
- **Found:** neither path would have opened in any run: the Gifted of life or mind (Tallow) and the graves (Anvil) never met, so the balance slice must check a ten-year run that sees a necromancer. The fey-touched rests on the map: only a valley whose old place lies near home (Tallow, 17 tiles) sees one. Children are a real share of the dead, so the child rules meet play, not only tests. Taught Gifted still leave (as Slice 7 found). One rotten-ice drowning in 10 Anvil years after the ice fix (Zharra, day 2675): within design per the coordinator (the hazard is kept, V-313), noted for the balance slices.
- **Estimated (not measured):** everything the two paths do in the pictures. Zharra (Anvil) is shown as if her faint gift of mind were a true one (power 4); her losses, Throkk's grave goods (a stone hoe), Uzgoth's untrue tale (day 113) and her wedding to Uzgoth (day 1627) are the run's. Ketvald (Tallow, the hunter, 153 hours by the lake after dark in 2.8 years) is real; the Fair Folk's doings are not.

## Answers (V-357; recommendations)

- **q1 Who walks the necromancer:** a grown Gifted of life or mind, taught or not, who has buried someone close (spouse, parent, sibling, close friend); sitting at the grave and speaking with the dead need no teaching (bends V-320 q3's "no self-taught magic" for these quiet stages only); raising needs a teacher or a book of the dead (a new book kind, a grave-robber's possible find).
- **q2 Speaking with the dead:** one true thing the dead knew, a line naming the dead: a hidden or lost thing found, who robbed their grave, or a tale of theirs put right; grief eases a step each time; the speaker draws away from the living (comfort only at the graves).
- **q3 A raised dead:** a dead beast (flock or hunt) walks the lane at night and keeps beasts and thieves off the necromancer's home a season; a dead worker does one night's labour at the necromancer's own trade and lies down at dawn; at most one raising a season; never harms anyone; anyone awake who sees it feels dread and the tale spreads.
- **q4 A raising seen:** heard at the moot under every Strange ways setting, Welcome too (amends MAGIC.md's "found out under Strange ways"): first hearing warns and the grave is filled in, the second casts out; the raised one's kin hold it against the necromancer for life.
- **q5 Taken by the Fair Folk:** gone a year and a day (bed and work empty, a line); kin may keep watch at the old place on the last night; back changed (a gift woken once or made stronger, a strange way); with no watch, 1 in 3 never come home, mourned with no grave.

## Defaults (the round's veto list; blank means each stands)

- The necromancer opens within a season of the burial and needs a grave or a cairn to sit at; under Burn grief stays grief.
- Raising needs a grave under a year old or a beast dead within the month; a cairn is never opened; the dead law at Burn also turns the path.
- Nothing is raised from or spoken with at a child's grave; only a grown-up's body or a beast is raised; a raised dead never goes near a child and children feel none of the dread. No child is taken, given gifts at the door or bargained for; a rot falls on the store, never a person; a taken parent's children are kept by kin as orphans are.
- Necromancer signs (each a tale if seen): lights at the burial ground, earth turned, a dead beast on the lane; the burial ground brings dread to passers for a season after.
- Necromancer turns: Burn, a new spouse, their faith's keeper. Ends: lays the dead down; found out and cast out; worn out by raising (each raising costs as an overcast). The restless ground is left for Phase 8.
- The fey-touched opens on a grown-up with 8+ hours after dark, alone and awake, within 8 tiles of the old wood or deep lake in a season; no gift needed (threshold to tune per season in the build).
- Fey stages: lost a night (back at dawn, strange a week); gifts at the door once a season (2 in 3 luck: a find in the store or a row a step better; 1 in 3 rot: one store pile spoiled); bargains (store goods left at the old place by night for the household's luck); taken.
- Fey turns: a ward on the household's door (stops gifts and bargains), kin keep them home, their faith's keeper. Ends: home changed (gift woken), taken for good, or the valley's cunning one (finds lost beasts and things).
- The Fair Folk are never drawn (lines, lights, footprints only); both paths secret to the valley until seen, every stage shown to the player and a ledger line naming its cause.

## Done when (Slice 8)

Under Burn the necromancer has nothing to raise; nobody under grown is taken, raised against or bargained for; each path ends at least three ways in content (necromancer: lays the dead down, cast out, worn out; fey-touched: home changed, taken for good, the cunning one).

## Part 1 as built (V-362)

The necromancer, in engine `rite` (`dead.ts`, `raise.ts`, `deadmoot.ts`), callings.json `necromancer` and `dark.dead`. Acts run at 22:00 at the grave of the one mourned. Speaking: the grave's robber first (the speaker holds `grave-robbed` about them), then the dead's hidden things (left unowned for the haulers), then a tale of them grown past its truth (the speaker's copy set right). Raising: a beast whose death line (`dark.dead.beasts`) came within 28 days, else the newest grown-up's grave under a year (the mourned one's first); a worker lays `labour.hours` of their trade's output by the door (jobs.json `outputs`, else logs). Nothing is raised while a child lives in the household or is within 8 tiles of the door, and a grave gives up its dead once. Thieves are kept off only by dread: those who saw a raising take half as often (as after the gibbet). Witnesses: grown-ups awake within 8 tiles of the door. The book of the dead is an item (`dead-book`), hidden with the robber's stash.

- Defaults read this way: "never near a child" as no raising at all while a child lives in the household or is near the door; "their faith's keeper" as the shrine (no keeper role exists), a fresh `worshipped` memory stepping back 4 in 100 a day.
- Left for later: the burial ground's season of dread to passers; lights at the burial ground and turned earth as signs (the stage signs are talking at the grave and answering the dead); drawing away from the living; a person-sheet row (Slice 9).

## Part 2 as built (V-363)

The fey-touched, in engine `rite` (`fey.ts`, `taken.ts`), callings.json `fey-touched` and `dark.fey`. Hours after dark alone by the old wood or deep lake fill a `feynight` row for the season, which the path's `fey` test reads. Acts run at 23:00: a night lost, something at the door (a find laid by it for the haulers, or a rot on the biggest store pile), a bargain from the store, and at the last stage the taking. The taken come home on the green after a year and a day, a gift woken or made stronger.

- Defaults read this way: "a find in the store" as three of honey, herbs, berries or salt laid by the door; "kin keep watch" as any grown partner, parent or child alive at the year's end (nobody walks out to the old place); a ward of any kind over the door stops gifts and bargains.
- Left for later: a row a step better as luck; the cunning one finding lost beasts and things (the end and byname only); lights and footprints at the old place; the lost night costing sleep; a person-sheet row (Slice 9).
