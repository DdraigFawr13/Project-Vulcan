# blaze

Fires that spread, and the water line (P8 Slice 6).

Detail: `docs/FIRE_AND_FAMINE.md`.

- **Public API:** `index.ts`: `blazeSystem` (every minute, after raid, stream `blaze`), `blazeNow`, `burningNow`, `fetching` and `inFire` (care), `fireRung` (one person's minute of a fire, called by care `danger`), `throwTorch` (raid), `strayFlame` (herding: a flame lash in a fight may light dry, empty thatch).
- **Content:** `blaze.json` (`BLAZE_SCHEMAS`, schemas-blaze.ts): the fire table `things`; `cards.json` `fire`; tales `fire-*`; events `blaze.*`; memories `burned-out`, `fought-the-fire`, `pulled-from-fire`, `fire-*`.
- **Begins (`spark.ts`, `begin.ts`):** a due `fire` threat (story, cause `dry`) waits for a real spark: a lit hearth in a thatched house nobody is in, or a worked `forge` or `oven` beside thatch. Lightning after `quietYear` (before it build `storms.ts` burns one roof). Raiders refused may fire an empty roof.
- **Spreads (`spread.ts`, `things.ts`):** each minute what stands within `reach` of the fire (thatch, timber and wattle walls, ricks, woodpiles) may catch, once a fire: 1 in the table's minutes, slower for every bucket coming. A roof burned out goes with goods in it; burned walls are plans again; the house is a `burnt` row until both stand (build `isBurnt`: no bed is given in it).
- **Fought (`water.ts`):** the first grown-up to see it raises the cry; those in earshot who are not timid come, and on the bell all who can, save the guard. The bell rings when a second place catches or by the player's own ring. Buckets a minute: people in line × `people` over the tiles to the water.
- **Out (`rescue.ts`, `after.ts`):** all inside walk out; a grown-up lying ill is fetched by the bold or their kin, or badly burned as the roof falls. One closing line; memories, blame and forgiveness by nature.
- **State owned:** tables `blaze`, `burning`, `bucket`, `burnt`; state `boltSeen`.
- **Read by others as data:** build `burntrows.ts`, defence (a ring for a fire shelters nobody), card (`bell` lever), worker `burning.ts`.
- **Invariants:** no child is caught by a fire or carries water; nobody is ordered (V-041); fields and woods never burn; draws only from `blaze`.
- `dragonFire` (P8 Slice 9): a dragon burns the nearest bare thatch with nobody in it, else a rick. One waiting by the green keeps nobody from the bucket line (herding `robbersIn`).
- **Test tool:** `testfire.ts` (`showFire`, refused outside test mode).
- **Tests:** `blaze.test.ts`.
