# Dragons (Phase 8 Slice 9)

Detail for Slice 9 of `docs/phases/PHASE_8.md`; the design is `docs/THREATS.md` section 2 "Dragons" (V-374). The clock is `docs/STORYTELLER.md` (V-380), the fight `docs/THE_FIGHT.md` (V-376) and `docs/RAIDS.md` (V-432), the blaze `docs/FIRE_AND_FAMINE.md` (V-435), the card `docs/HARDER_CHOICES.md` (V-429, V-430). This file holds the mock-up's measurements and answers (V-439).

## Mock-up (2026-12-26)

Round `questions-p8-s9-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/U2VGQzLAqHdy6ACvm8qGVr (a dragon by the green, the proposed card and the Region page in the live game at 390 px, sample lines, a three-valley table). Morgan answered on 2026-12-26 ("I approve all as recommended"): every recommendation, q3 asked of them directly because it changes an earlier answer; no default vetoed. The round is closed. A fresh reviewer read the page: 12 findings, all taken as a change to the design, the page or its stated limits.

- **The world's record** (180 random worlds, 540 valleys, main `3ff7817`; scripts and data in the project files `vulcan/p8-s9-mockup/`): a world wakes one dragon at a time. Alive at the end: 53 greedy, 35 wrathful, 46 slumbering; 46 worlds have none. Valleys by days' walk to the lair: 8 within 6, 43 within 12, 92 within 21 (36 greedy, 30 wrathful, 26 slumbering). 21 days is the dragon's own `raidRange` (30 world cells) at the region's scale. The lair is on the visible region map in 8 worlds of 180.
- In 40 worlds people hunted dragons 522 times and killed 7.
- **The usual test valleys have none near:** 25 (`crow/1`, asleep) to 70 days (`anvil/1` 42, `smoke/2` 43, `tallow/1` 56, `ledger/1` 59, `glen/1` 70). Use these three (672 days, settings left alone; people, food, beasts and carvings on day 531, the second autumn):

| | `amber-hope/1` Cwm Llandun | `clay-nant/1` Glen Rhiwwen | `cinder-ridge/2` Dhartashdale |
| --- | --- | --- | --- |
| Dragon | Eurwen the Greedy | Rhuddwen the Wrathful | Ysgythr the Slumbering |
| Lair | 4 days north-west, on the map | 6 days south-east, off it | 17 days east, off it |
| Record | paid 126 times; Pendyn, Years 48 and 49 | 80 dead at Spitehole, Year 249 | asleep since 215, wakes 256 |
| Dies of age | Year 258 | Year 367 | Year 462 |
| People | 17 | 12 | 6 |
| Food | 7,873 | 6,658 | 3,801 |
| Food on day 671 | 14 | 31 | 12 |
| Beasts kept | 0 | 15 | 13 |
| Carvings | 351 | 195 | 165 |
| Raids | none | none | 1, by night, unseen |

- Play's Year 1 is the world's Year 251, so 256 is the sixth year.
- Nearly all of a young valley's wealth is carvings (10 points each).
- The store is near empty at the end of the second winter in all three, so a spring visit would find little food.

## Answers (V-439; Morgan, every recommendation)

- **q1 Which valleys:** a dragon alive in the world's record whose own `raidRange` reaches the valley, about 1 valley in 6 (awake from the start in about 1 in 8). No dragon in range, never one. The picker's valley card and the Region page name it from day one: a lair mark on the map, or an arrow at the edge, and a row with its days, whether it is awake (or the year it wakes) and a line of its record with "why?".
- **q2 What it wants follows its temper** (`dragons.json`). Greedy: a third (`tributeShare`) of the food, kept beasts and fine things. Wrathful: asks nothing, takes beasts and burns an empty roof, comes about twice as often. Slumbering: nothing until its recorded waking year, then as hungry for beasts, and asleep again after 5 to 15 years. A herdless valley is asked for food in place of beasts.
- **q3 When:** amends V-374 and V-380, which draw every threat by chance, for dragons only: the first visit is booked, not drawn: the second autumn once the harvest is in (a slumbering one, the autumn of its waking year). Each visit still counts as a threat on the one clock, waits out the quiet spell and the breather, and always lands by day on open ground near the green. Later visits follow the last answer: paid about 2 years, unpaid about half a year (wrathful about half those), hurt about 3 years.
- **q4 A price on its head:** goods set apart (40 carvings, a guess) draw a named hunter from the nearest place, who lives in the valley until the next visit and then meets it on the valley's ground. Whoever keeps arms may choose to stand beside them (V-041). Paid only if the dragon is hurt or killed; one who fails goes home, wounded or dead, and the goods stay. That visit opens with the fight; the card comes only if the dragon wins.
- **q5 Can it die:** rarely; mostly it is hurt and stays away. A kill is for good, no other takes its place; a few fine things from its hoard and a tale come to the valley.

**The card** (one a visit; an act that cannot be paid is not offered):

- *Lay out its price* (greedy) or *Leave it the beasts* (a third of the herd; a wrathful one accepts about 3 in 10, a slumbering one 6 in 10, the numbers borrowed from `courtAccept`). Carried out as an ask by those willing, whom the plate names. Refused, it does as below.
- *Put a price on its head*: the goods set apart, and today it does as below.
- *Say nothing*: it takes a third of the food (greedy) or up to 2 beasts (the others), never fine things, may burn one empty roof (a wrathful or refused one always does), and is back sooner.

Paying costs more goods and buys quiet years; silence costs fewer goods, a roof at risk and a quick return.

## Defaults (the round's veto list; blank means each stands)

- Hard limits, not on the list (V-250 q6, V-374): no child is harmed, nobody is carried off; it strikes only grown-ups who chose to stand.
- It burns only empty roofs and ricks; the fire then spreads by V-435's rules.
- One stop a visit, when the shadow crosses. In the first autumn it passes far off, one line, no harm.
- Nobody is ordered to pay, carry or fight. The Tribute law stays about people.
- It dies of age in the year its record sets (`born` + `lifespan`).
- Stand-in art drawn by code. Older saves don't open.

## For the build

- The region's story keeps no creature today: carry the dragon's name, temper, lair, `born`, `lifespan`, `asleepUntil`, hoard count and a few record lines from the package's history into the region, each line citable by "why?". Temper numbers come from Vulcan's own `dragons.json` and `creatures.json` (`draig`).
- `storyteller.json` gains kind `dragon`: its cause is a dragon awake and in range; its first day is booked (q3). Check it with valleys with no dragon: `anvil/1` never sees one.
- The card's acts are new commands, not `setLaw tribute`; the mock-up picture only borrowed that shape. The card shows the dragon's face, not a villager's.
- The walk-in stranger of `asks/masters.ts` is the pattern for the hunter; the fight by rounds of `herding/raiders.ts` for the stand. A dragon should lose heart to wounds, not to numbers.
- PixelLab: USD 0, subscription expired (0 of 2,000, checked 2026-12-26). The page's dragon is `page/dragon.py` in the project files (176 by 136 px, about 5 tiles wide).
- Guesses to tune: every day count, 40 carvings, the odds of a roof, of a hurt and of a kill. No fight odds were estimated.
- Test: price from the day's store and record; a dragonless valley has no kind to draw; a slumbering one never comes before its year; no child in the struck list; a visit that falls at night waits for morning.

## Build, engine (V-444, 2026-12-27)

`src/engine/dragon/` holds the visit, the price, the bounty and the meeting; region `dragon.ts` finds the dragon and its record; numbers and words are `dragon.json`. Built as the answers and defaults above, with these points settled in the build:

- **All the food in the valley counts,** the heaps by the fields too, not the store alone: in the second autumn most of a harvest still lies out. A gift, a price and a taking all count it so.
- **What it stands to lose heart to:** a deep wound, not numbers. The price is earned when it is driven off wounded or killed. Wounded but still holding the green, it earns the hunter nothing.
- **The hoard is a fixed list** (three gems, two cups, two rings, a crown): the world's record keeps no count of it.
- **The price is handed over at once** by those willing, half an hour after the order, and the line names them. Nobody is drawn walking out with it.
- **A dragon waiting on the green stops nobody** fighting a fire or taking in a master, and it is no reason for the card once it has gone.
- Magic can turn it for a day without a wound; then nobody is paid.

**Odds of a meeting**, 200 staged fights a row, the real engine:

| Standing with the hunter | It goes home hurt | It is killed | It holds the green |
| --- | --- | --- | --- |
| nobody | 22 | 1 | 177 |
| 2 who keep arms | 164 | 5 | 31 |
| 4 who keep arms | 178 | 15 | 7 |

**Two years left alone but for the card's answer**, from the same day 530 (every visit; people, food on day 760):

| | Say nothing | Pay | A price on its head | The same, with arms kept |
| --- | --- | --- | --- | --- |
| `amber-hope/1`, greedy | day 539: 2,377 food; day 716: 61 food. 12, 128 | day 539: 2,382 food and 108 carvings, six would not carry it; next due day 1,204. 14, 180 | day 716: the hunter, alone, is burned and dies of it. 13, 208 | day 729: two stand with the hunter and it still holds. 13, 139 |
| `clay-nant/1`, wrathful | days 531, 633, 712: 2 beasts each; two fires, one roof. 13, 15 | scorned all three times; three fires, two roofs. 12, 157 | day 633: the hunter breaks; day 711: none left to meet it. 11, 155 | day 633: four stand with the hunter, it goes home hurt; next due day 1,631. 10, 142 |

- `anvil/1`, with none in range, plays 300 days to the same line as on `main`.
- Nobody but a hunter was hurt by a dragon in any run. The other deaths were hunger, flux and river ice.

**For the balance slice:** a second visit in late winter finds next to no food (13 to 61); the first takes a third of a harvest, and each valley was near starving by spring, as the mock-up's runs without a dragon were. A wrathful one took the gift 0 times in 3 (the odds are 3 in 10). A lone hunter nearly always loses, which only shows once they have. A new hunter can leave or die before the next visit.

Runner and data are in the project files `vulcan/p8-s9-build/`. Saves from before do not open.

## Build, screen (V-444, 2026-12-27)

- **On the map** it is drawn with the wild animals, five tiles wide, standing by its feet. While it flies it is over the trees and is seen over land nobody has walked. A tap on any part of it opens its page; a person or animal under it still wins the tap.
- **Its card** wears its face and is centred on it. Its page says what it is doing, its way, its price or the gift, what is on its head, and that it never strikes a child.
- **The Region page and the picker** name it from the first day, with a cave mouth at its lair, or an arrow at the map's edge towards one off the map.
- **Test mode** has "Bring a dragon" on a tile's page.
- **The art is a stand-in** drawn by `tools/draw-dragon.mjs`, as the art service had no credit: one red dragon for every temper, in three poses each way.

**The sleeping dragon**, `cinder-ridge/2`, played from day one: nothing for five years, then it wakes on day 1,875, in the sixth, hungry. Say nothing and it takes 2 of 10 beasts, next due day 2,036. Lay out its price and it takes 3 beasts and is next due day 2,520; nine would not carry anything out. Nobody was hurt by it, and 23 or 24 were alive on day 1,960. For the balance slice: to a settled place of 22 with 23,218 food this is a small loss.
