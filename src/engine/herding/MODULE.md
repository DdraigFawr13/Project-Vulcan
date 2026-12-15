# herding

The people's side of the wild and the flock (P5.4, V-109, V-111): hunting, fishing, tracks, the pack, herding, the watch fire.

- **Animals:** the herds and the pack are `wild`'s, kept herds `flock`'s; hunting, fishing, fleeing and attacks live here (`hunt.ts`, `fish.ts`, `flee.ts`, `fight.ts`) through `wild`'s API.
- **Public API:** `index.ts`: `attacksMinute`, `endHunt`, `fishing`, `herdWatch`, `herding`, `hunting`, `isWatchFire`, `lateUntil`, `predatorRung`, `syncLures`, `takeUpFishing`, `takeUpHerding`, `takeUpHunting`, `tracksMinute`, `watching`.
- **The wild valley, the people's side (P5.4a):** hunting, fishing, tracks and the midden's draw: see `docs/WILD_AND_FLOCK.md`. Valley leans (6U): a catch is told to lean `fishCaught` and scaled by `fishShare`; anglers go lean `lakePull` steps further for a lake while the fish lean holds; a deer, boar or goat killed is told to `leanTook`.
- **Fight or flee (V-109, V-111):** see `docs/WILD_AND_FLOCK.md`.
- **Herding (Phase 5 Bundle 3, V-041):** `herd.ts`, `herdtask.ts`, the Herding row: `docs/HERDING.md`; while a sky warning stands (band `warnedNow`, V-286) the flock stays folded.
- **The watch fire (Bundle 6):** `watch.ts`, from `herd.ts` `herdWatch`: within `flock.watch.nights` of a pack sign a fit holder of a calling with a `watch` push (the champion, engine calling), else the best-placed fit herder, sits up by a fire at the fold (`flock.watchLit`, wild `setWards`), sleeping late after (`lateUntil` in `mind.ts`); too little firewood or nobody gives `flock.noWatch`.
- **Events:** `work.tookUp*` for hunting, fishing and herding; the hunt, fight, flee and watch lines in content `events.json` (see the docs above).
- **State owned:** the person fields its jobs use (`job` `hunt`, `fish`, `herd`, `task`, `target`); no tables of its own.
- **The cry (6B review q2, V-208):** `cry.ts`, from `fight.ts`: bold, armed grown-ups in earshot run to one a wolf falls on; the fight waits `wild.folk.cry.minutes` for them (`docs/WILD_AND_FLOCK.md`). State: people state `fWolf` and the other `f*` keys while a fight is under way.
- **Tests:** `cry.test.ts` (a neighbour in earshot answers and strikes; none from beyond it); `wild.test.ts` (slow tier: hunting, fishing, standing or fleeing, the pack's attack, tracks, the midden); `herd.test.ts` (slow tier); `watch.test.ts` (a watch turns the pack).
