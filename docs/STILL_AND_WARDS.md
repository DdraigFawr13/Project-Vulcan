# The still, the ward-carver, enchanting and the bargain-witch (Phase 7 Slice 6)

Detail for Slice 6 of `docs/phases/PHASE_7.md`; the design is `docs/MAGIC.md` "Stations" and "The bargain-witch" (V-320), built on the gift (V-328), learning (V-330, V-336, V-339), spells (V-332), magic seen (V-334) and the screens (V-338). This file holds the mock-up's measurements and answers (V-343).

## Mock-up (2026-12-15)

Round `questions-p7-s6-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/QjanEcupaDhSnrwwEBBoS2 (the item page, the house page and the ledger drawn into the live game, Tallow valley 1, at 390 px). Recommendations taken as answers (Morgan 2026-12-14 21:29 UTC, "Continue with your recommendations"); the round stays open for vetoes. A fresh reviewer read the page: 8 major and 10 minor findings, all taken but one (the portrait's school mark, V-338 q3, is not drawn in the pictures). Source and data: `/mnt/project-files/vulcan/p7-s6-mockup/` (`data/run.mjs` the runner, `data/an.py`, `data/aura.mjs`, `scenes.py` and `scene.cjs` the pictures, `qs.py`, `gen.py` and `body.html` the page, `round.py` the round).

- **Measured (main `9dc1a8a`; `anvil/1` and `glen/1` 3 years, `smoke/2` 2.8, `tallow/1` 2.3):** 63 people lived there (6, 18, 29; Glen 10). Silver ore, gold ore, gems and obsidian stored: 0 in every valley, though Tallow took up prospecting 143 times. Most stored at once: herbs 54, 61, 26 (Glen 13); bone / hide / fat 218/110/108, 118/59/68 (Smoke hunted from year 2), 318/156/195 (Glen 139/72/64). Nearest surface aura spot from the store: 48, 63, 20 tiles (Glen 23). Smithing taken up 77, 157, 0 times (Glen 74): Tallow had no smithy. Houses 11, 18, 22. Sickness bouts 5, 7, 67 (Glen 12); draughts given 7, 8, 6. Pairs with bad blood, most at once: 0, 0, 4 (Glen 2). Gifted: only Tallow, Vigvald (life 6, cheerful, steady) and Bjornil (earth 6, melancholic, solitary; left late in year 2), both untaught; no hedge-witch came in any run. Tallow had 5 greedy grown-ups, none Gifted.
- **Found:** a rare-ore-only enchanting would wait years or never come; herbs and beast parts never limit the still; nobody in any valley fits the bargain-witch, so it will be rare and mostly in big valleys; curse buyers are few.
- **Estimated (not measured; nobody casts yet):** every draught, enchantment, ward and curse in the pictures; Vigvald is shown taught and as if greedy, Bjornil as if taught.

## Answers (V-343; recommendations)

- **q1 The still:** worked only by a taught Gifted of life, water or mind, or a hedge-witch who stayed (widens MAGIC.md's "the hedge-witch's still"). Draughts from herbs and a beast part: fever (a sickness eases as if soothed), sleeping (a full night's rest), beast salve (a hurt beast). Each costs the maker one cast of rest; anyone can give one.
- **q2 Enchanting:** a taught Gifted and the smith together at the smithy, from a finished tool or blade, a beast part (bone, hide or fat) and one rare thing: silver, gold, a gem, obsidian, or stone dug at an aura spot; at most one a season per Gifted.
- **q3 Wards:** a ward works on one thing the household asked for after a misfortune: beasts (wolves keep off its ground), sickness (a catching sickness gets in half as often) or witchcraft (no curse lands on its household). No spell crosses the door either way; the hedge-witch will not sleep under that roof.
- **q4 A curse:** a small real harm to one grown-up the buyer has bad blood with: a week's fever that never kills by itself, a field row soured to half, or a beast of theirs lamed. Never a child, never a death.
- **q5 A curse traced:** the buyer is heard at the moot under the Punishment law as for a harm done, the witch under the Strange ways law as a Gifted found out; the cursed one's grown kin hold bad blood against both.

## Defaults (the round's veto list; blank means each stands)

- The still is a small Build sheet row (wood and a pot), wanted once someone who can work it lives there; a Draughts stock level on the store, like Candles.
- Draughts: fever (2 herbs, 1 fat), sleeping (2 herbs, 1 bone), beast salve (2 herbs, 1 fat); about 1 in 10 goes wrong (the drinker sleeps the day away or is sick a day), with a line.
- Enchanting is a Work sheet row; a Gifted works it only when a smith is free and the rare thing is in the store, on a tool of the trade the valley works most.
- Grown-ups only: a child never holds an enchanted thing and no cost falls on a child; draughts are not spells, so they cross a warded door, and a child in a warded house is always nursed; a sleeping draught never mends the burnt-out's worn rest.
- One gift and one cost per school: fire works in any cold, scorches its holder now and then; earth never wears out, its holder walks a tenth slower; water halves its fields' watering, its holder takes chills; air works a tenth faster, its holder sleeps an hour less; life reaps or heals a tenth more, thirsts (cuts its holder now and then); mind keeps its holder from being caught off guard by a beast, bad dreams.
- An enchanted thing names its maker, caster, rare thing, beast part and cost on its page; each time the cost fires it is a ledger line.
- The ward-carver is a taught Gifted of earth or mind; one ward a season; paid in goods by the household that asked; a ward stands until the door is taken down.
- Under Watch or Drive out, a household that fears a Gifted asks for a ward against witchcraft.
- The bargain-witch (a `callings.json` dark entry on 6E's frame): opens on a taught Gifted of mind or life who is greedy or holds bad blood against someone, with a still in the valley; stages the cunning one (finds lost and stolen things, lifts a blamed curse, eases a birthing beast), charms for goods, curses for goods, feared and owed.
- A buyer is a grown-up with bad blood against another grown-up, greedy, bitter or vengeful, with goods to pay; the curse line names buyer, reason and price, Secret until traced.
- A curse is traced when the witch is named at the moot, when the buyer boasts at the tavern, or when a ward against witchcraft stops it and the carver says so.
- Turns: a kindness from someone she cursed; a curse traced. Ends: rich and feared, cast out, killed by a cursed one's kin (as the avenger), or the pedlar carries her name to other valleys.

## Done when (P7.4, P7.7)

An enchanted item names its source materials in the inspector; a warded door's inspector names its carver and what it wards against; every curse names its buyer in the ledger; no curse, cost or bargain touches a child.

## Part 1 as built (V-348): the still and its draughts

Engine `src/engine/cunning/` (MODULE.md), content `cunning.json`.

- **Who:** a taught, grown Gifted of life, water or mind, or a hedge-witch who stayed, not Tired, at the work of the gift (the gift row's takeUp, after healing and warming).
- **The still:** a carpentry piece of 4 wood and a pot (buildings.json `still`), wanted once such a one lives there, against a wall of their room, else the largest. With no pot to be had it waits with one line and leaves the bench to other pieces (carpentry used to take a waiting piece up again every minute).
- **Draughts:** while draughts held and brewing are under the new Draughts plate (a few 3, plenty 8; starts at a few), the maker works 120 minutes (less with Healing) and makes the one held least whose inputs the store has: fever (2 herbs, 1 fat) or sleeping (2 herbs, 1 bone); a cast of rest; `still.brewed`.
- **Fever draught:** the healer's draught takes one before herbs: all a herb draught does, and the sickness ends a day sooner (`still.given`); one in 10 goes wrong and it lasts a day longer.
- **Sleeping draught:** at 22:00 a grown-up asleep with rest under the Tired line (not the burnt-out) takes one: rest to the full (`still.slept`); one in 10 sleeps until noon the next day.
- **Left for later parts:** beast salve (no hurt beasts yet; part 4's lamed beast brings it), enchanting (part 2), wards (part 3), the bargain-witch and curses (part 4). Art: script-drawn stand-ins (`tools/draw-still.mjs`).
- **Traced (forced, not a real run):** Tallow 1, its life Gifted Vigvald taught on day 7 and a pot laid in the store: the still was wanted on day 49 and built; no fat or bone was in the store on day 77; 3 draughts made by day 307 (17 fat, 28 bone in store then). Without the pot, Tallow has no kiln and the still waits.

## Part 2 as built (V-350): enchanting

Engine `src/engine/cunning/enchant.ts` and `cost.ts`, table `charm`; content `cunning.json` `enchant`.

- **Who and where:** a taught, grown Gifted, not Tired, at the work of the gift (the gift row's takeUp, after healing, warming and the still; the row is the Work sheet lever, so a Gifted left at the start level reaches it only when no other work is found), with the valley's best awake grown smith (most smithing) named beside them, at the built forge. At most one a season per Gifted.
- **What:** the best unenchanted tool, free or held by a grown-up, of the kind the valley worked most this week; the beast part the store holds most of (bone, hide or fat) and the first rare thing it holds (silver ore, gold ore, gems, obsidian, an aura stone); 240 minutes; a cast of rest; `enchant.made` (in the annals) names Gifted, smith, tool, rare thing, part, gift and cost.
- **Aura stone:** with no rare thing in the store and no aura stone lying anywhere, the Gifted walks to the nearest tile within 4 of a surface aura spot they can reach (a spot may lie on a lake or a peak) and digs 120 minutes; the stone is laid there for haulers (`enchant.dug`).
- **Gifts and costs:** read by other systems through entity `charm.ts`. Fire warms its holder 8 degrees / scorches (a light burn, 1 in 480 waking hours); earth never wears / its holder walks a tenth slower (no roll); water lets its holder water twice the rows a pail / chills (a line, then the chill, 1 in 960); air works a tenth faster / an hour's sleep (1 in 24 sleeping hours); life works a tenth faster / cuts (1 in 480); mind keeps the wolves from singling its holder out / bad dreams, an hour's sleep (1 in 48). Each firing is a line and is counted on the charm.
- **Children:** a child is never handed an enchanted tool (equip, dawn swaps, handing down), a child's tool is never chosen, and costs roll only on a grown holder.
- **Item page:** `enchanted` (Gifted, school, smith, date), `enchanted from` (rare thing and part), `gift`, `cost` (with how often it fired). Done-when P7.4 met.
- **Art:** stand-in `item.aura-stone` (`tools/draw-still.mjs`).
- **Traced (forced, not a real run):** Anvil 1, its last founder made a taught fire Gifted on day 7 with the gift row first and 20 bone laid in the store: the forge stood on day 15, and in 180 days they dug 3 aura stones (the mind spot on a lake, from its shore) and enchanted 3 tools, one a season (days 16, 86, 169: a pick, a sickle, a hoe); at 1 in 240 the pick scorched its holder 15 times, so the odds were halved to 1 in 480. Left at the start level, the Gifted never reached the gift row in 300 days (other work always came first), and Anvil held no beast part until day 255.

## Part 3 as built (V-351): wards

Engine `src/engine/cunning/ward.ts`, table `ward`; content `cunning.json` `ward`.

- **The ask:** each day at 09:00, a household in a built home (no hedge-witch among them) asks the first taught, grown Gifted of earth or mind in the valley (not one of their own) for a ward after a misfortune of the day before: one of them fell sick (against sickness) or a wolf went for one of them (against beasts); none while such a ward stands or is asked (`ward.asked`, citing the misfortune).
- **The carving:** at the work of the gift (after healing, warming and the still, before enchanting), not Tired, one a season, 120 minutes beside the door; the store pays the one of cloak, tunic, smock, candle, wax candle, honey or smoked meat it holds most (`ward.carved`, in the annals). It stands until the house is no longer built.
- **What it does** (read through entity `wardOn`): against sickness, a sickness is caught by the household half as often; against beasts, no wolf singles out anyone within 4 tiles of the door; either way, no healing or warming spell from a Gifted of another household reaches those under the roof. Draughts still cross. Witchcraft wards come with part 4's curses (and the Watch or Drive out asks).
- **House page:** a `Ward` row: what it wards against, carver, date, asker, the pay, and that no spell crosses the door (done-when P7.7).
- **Traced (forced, not a real run):** Tallow 1, its last founder made a taught earth Gifted on day 7 with the gift row first: in 200 days, one ward, against sickness over Vigvald's house after Ketvald's flux, asked and carved on day 130, paid with a wool tunic (only 3 sickness bouts and no wolf attack in those days).

## Part 4a as built (V-353): the bargain-witch and bought curses

Engine `src/engine/cunning/bargain.ts` and `trace.ts`, table `curse`; content `callings.json` `bargain-witch`, `cunning.json` `curse`, health ill `witch-fever`; calling bar tests `taught` and `station` (`src/engine/calling/gifted.ts`).

- **Opening:** a taught, grown Gifted of mind or life, with a made still in the valley, who is greedy or holds bad blood (a fresh `wronged`, `insulted`, `humiliated` or `brawled` memory). One path a person, as every dark path.
- **Stages:** the cunning one (once a week she eases a sick grown-up who is not her kin and not under a ward a day sooner, for 2 goods from the store into her stash, `cunning.eased`); after 3 easings and 28 days, curses for goods (once in 14 days, 3 goods); after 2 curses and 28 days, feared and owed (curses once in 10 days, 4 goods). With no bargain in 84 days she steps back, and from the first stage gives the trade up. A stash of 20 held 28 days at the last stage ends it: rich and feared. Each easing or curse costs her a cast of rest; never while Tired.
- **A buyer:** a grown-up who is greedy, hot-tempered or melancholic (the game's tempers nearest "greedy, bitter or vengeful") holding a fresh grudge about another living grown-up not already sick: the bad-blood memories (`colony.moot.badBlood`) or the avenger's wrongs (robbed, flogged, branded, put in the stocks, kin cast out, hanged or killed, cut deep, owed the blood price, cowed; `curse.grudges`). Bad blood alone was held on 0 days of Tallow's first 250. The store pays for them (the goods of `curse.pay` it holds most).
- **The curse:** a wasting fever at once, 7 days abed, which never turns grave and never kills (`cunning.cursed`, naming buyer, reason and price, Secret until traced). Never a child: buyer and cursed are both checked grown.
- **Witchcraft wards:** asked after a wasting fever in the household, or under Watch or Drive out by a household one of whom fears a Gifted of another house. A carver who sells curses carves none. A curse on someone under one is turned aside: `cunning.stopped`, the carver naming witch and buyer.
- **Traced:** by the ward; by the buyer boasting at the tavern (1 in 10 evenings they drink there); by a moot hearing or accusation of the witch since the curse. `cunning.traced` (annals); the buyer charged under the Punishment law (`cursed`, "buying a curse"); the witch's gift counts as a spell seen outside her house, so the Strange ways law hears her at the next moot under Watch; she holds `curse-traced`, her turning point (a step back); the cursed and their grown kin hold `kin-cursed` about both, which is bad blood and one of the avenger's openings.
- **Measured (one year each, default levers):** Tallow, Smoke and Anvil: no grown-up held a grudge on any day, so no buyer (the mock-up's bad-blood pairs came in later years). Tallow (forced taught, greedy): the path opened on day 140, eased 3 sick, reached curses on day 199, sold none, gave the trade up on day 255.
- **Traced (forced grudge, Tallow):** Ingild cursed Vigvald on day 7 for 3 fare ("Robbed of all I put by, by Vigvald"); he fell to the fever. No carver there, so no ward.
- **Review fixes:** one curse a grudge; she never eases a curse's fever; a curse-seller carves no ward. A warded curse does not feed her stage; a moot hearing traces all her curses.

## Part 4b as built (V-355, which holds the rest)

- **Harms:** the fever, a row by their home soured to half, or a beast they tamed lamed (put down in 21 days unless salved).
- **Cunning work:** a thief's stash found, or a weak lamb saved, as an easing.
- **Turn, end:** a kindness from one she cursed; known and feared, the pedlar carries her name off.
- **Measured:** nothing new; no grudges, so no curses (for Phase 7 balance).
