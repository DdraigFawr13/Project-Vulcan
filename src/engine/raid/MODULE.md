# raid

Raids and sieges by named neighbours (P8 Slice 5).

Detail: `docs/RAIDS.md`.

- **Public API:** `index.ts`: `raidSystem` (every minute, after story, stream `raid`), `raidsOf`, `raidsNow`, `raidersOf`, `raidAsk`, `goodsWords`, `barred`; for the tribute card: `TRIBUTE`, `speakerOf` (the elder, else the most trusted grown-up), `readingOf` (what they would answer at a setting).
- **Content:** `raids.json` (`RAID_SCHEMAS`, schemas-raid.ts); `laws.json` `tribute`; `cards.json` `tribute`; tales `raid-*`; events `raid.*`.
- **Taking a threat (`take.ts`):** hourly each due `raid` threat (story `threatsDue`) becomes a `raid` row and its `raider` rows. A war or feud on that neighbour's record: warlike. Only hunger, or refused in need twice: hungry. The party is `party.per` of the grown-ups, `least` to `most`, at most a `fifth`th of their people. Camp: `siege.reach` tiles from the green on their road.
- **Hungry (`come.ts`):** at `night.hour` they walk in from the camp's place to the store.
- **Warlike (`siege.ts`):** `raid.camped`; `askAfter` hours on `raid.asked`; `answerAfter` hours later the speaker answers under the Tribute law as they read it (`raid.answered`, `raid.offered`, `raid.paid`), and again if the law is set otherwise while they wait. Refused, they come in at `due`. While camped nobody comes by their road (band `roadHeld`) and a beast near them may be driven off.
- **In (`come.ts`, `walk.ts`):** foes to the bell, guard, gate and fight's look (herding `raidersIn`). After their stay those near weigh standing (herding `fightRaiders`). Unbroken they take what they came for (`raid.took`), broken they are barred `bar.years` (`raidBar`). Then they walk home. The down are tended and go home, the dead buried.
- **The lord (`plea.ts`):** at `lord.counted`, over raids by his own realm's people: with favour at `plea.favour` he bars them.
- **Read by others as data:** story (`raidBar`; paid raids lure), colony trust (kin of raiders), band `roadHeld`, defence fence.
- **State owned:** tables `raid`, `raider`, `raidBar`; state `seen` (last line read).
- **Invariants:** no captive; no child, nobody down and nobody who did not stand is struck; no lever moves a raider or a colonist (V-041); draws only from `raid`.
- **Test tool:** `testraid.ts` (`showRaid`, refused outside test mode).
- **Tests:** `raid.test.ts`.
