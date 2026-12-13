# Into the mountains (6F Slice 6)

Detail for Slice 6 of `docs/phases/PHASE_6F.md`, moved out of `docs/WATER_AND_WEATHER.md` to keep reading lists under cap. Design form q11, q12 (V-271); spec form q8 (V-272); land law V-291.

## The system

- **Owns:** adits (a mine row kind beside `shaft`), rock-cut rooms (rooms like any other, build `rooms.ts`), props (a `prop` part, one log), cave-ins and mine floods (mine events), and V-193's bad air and miners' beliefs (spec form q8).
- **Reads:** a seam in a face (land `seams.ts`, V-215), stone wanted, the cellar want (keep `cellar.ts`), culture (a data entry per people), the land law, wet spells (weather), groundwater on level 1 (map `underground.ts`).
- **Gives:** adits, rock stores and rock homes from need; props as miners dig; cave-ins where a tunnel stands unpropped; floods from groundwater and long rain.
- **Lever reused:** the Mine row, the Building row, the land law, stock levels for logs.
- **Fact home:** the adit's row; a prop's day on its tile; a fallen tile's cause in `map.tileCauses`.
- **Fails:** no logs: no props, and the risk with it; miners dig on.
- **Tests:** a cave-in only where a tunnel stood unpropped, its line naming the missing props; a mine flood names the groundwater or the days of rain; under Leave it be or Work it gently no home is cut in the rock.

## Mock-up answers (2026-12-03, V-295)

Form https://claude.ai/artifact/2ELAYCc14KdKYpjyem8Pd4 (collection `answers`, q1 to q7 and `else`; every recommendation, by Morgan's 2026-12-03 "finish off phase 6 as you recommend for all"). Source and scripts `/mnt/project-files/vulcan/6f-s6-mockup/` (`python3 -I gen.py . > form.html`; probes `probe.mjs`, `probe2.mjs` at world creation, `run.mjs` full games). Runs on main `b78fac3`.

- **Measured, at the start:** a face is deep with 5 or more tiles of rock straight behind it. Nearest deep face / nearest real mountain (10+) / nearest seam in a deep face, in tiles from the green: Anvil 8 / 24 / 36; Ledger 26 / 53 / 49; Smoke 13 / 34 / 34; Glen 8 / 19 / 48. Deep face tiles within 16 tiles: Anvil 14, Glen 8, Smoke 3, Ledger 0. Boulders within 40 tiles: Anvil 111, Ledger 47, Smoke 85, Glen 63. Groundwater lies only on level 1, under the river and lakes (484 to 633 tiles within 32 of the green); levels 2 to 4 hold none, and every seamed ore lies on level 2 or deeper. Wet spells of 10 days or more in ten years (6F Slice 2's runs): Anvil 12, Ledger 12, Smoke 25, Glen 9.
- **Measured, played:** full games, time-boxed (Anvil 2 years, Ledger 3, Glen 2, Smoke 1): tunnel tiles dug Anvil 274, Ledger 54, Glen 245, Smoke 0 (no shaft wanted); stone held at season ends Anvil and Glen in the hundreds; logs held fell to none in Ledger from its second autumn and in Glen from its second summer, so stretches go unpropped even before props rot.
- **Adits (q1):** when the wanted seam shows in a deep face, miners drive an adit in on the level and slope it down to the vein's level by a stair: no ladder logs; the mouth is walked into. A seam in a thin face gets a shaft as today. Far adits are gone to with a pack, as far shafts are (V-227).
- **Stone from a face (q2):** when stone is wanted (held under its stock level) and a deep face is nearer the green than any boulder within the quarriers' reach (`quarry.reach`, 40 tiles), quarriers cut into the face (5 stone a tile, as the rock digs today) instead; the hollow can later become a store (q3).
- **Rock stores (q3):** when a cellar is wanted and a deep face lies within 16 tiles of the green, the cellar is cut sideways into the face (walked into, no stair), as cool as a cellar (`keep.below`), under any land law as cellars are; otherwise dug down as today.
- **Rock homes (q4):** under Bend it only (V-291), the Dvergar, Cewri and Redcap (a data entry per people) cut a home into a free deep face inside the town's building ring when a home is wanted; no roof, an even warmth like a cellar, dark without a lamp. Cewri start at Leave it be, so they do this only if their moot moves the law.
- **Props (q5):** a prop every 4 tiles of tunnel, one log, set as miners dig while logs are held; a prop holds the tiles beside it. A stretch dug while no logs are held is unpropped, with a line. A prop rots after about three years; miners renew the props of tunnels they still use, so old workings lose theirs and become unpropped, and may fall.
- **Cave-ins (q5, q7):** an unpropped tunnel tile may fall (proposal: 1 in 200,000 a day, three times that in a wet spell of 3 days or more or the thaw after a hard frost; tune at build). A fall blocks the tile (dug again like rock); whoever is under it is hurt as in a bad fall, and one in ten is killed; anyone cut off beyond it waits until the others dig through, as searchers find the lost (6W). The line names the missing or rotted props and the logs held.
- **Mine floods (q6):** breaking into groundwater floods the clay pit, cellar or level-1 tunnel nearest it (`map.opened` already finds the water); and a wet spell of 10 days or more runs down an open shaft or adit and floods the lowest dug tiles of its workings until a few dry days after the rain stops. Nobody drowns: miners climb out, work waits. Each line names the groundwater or the days of rain.
- **Bad air, the lost, beliefs (V-272 q8):** as settled; not asked again.
- **Defaults:** at most one adit or rock room cut at a time; a rock room is cut like a tunnel (it gives stone), then counts as a room like any other. At most one face is quarried at a time.
- **Estimate, ten years:** adits Anvil, Smoke and Glen 1 to 2, Ledger 0 to 1; rock stores Anvil and Glen 1 to 2, Smoke 1, Ledger 0; rock homes Smoke 1 to 3, the others 0 (law); cave-ins Anvil and Glen 2 to 5, Ledger 1 to 2, Smoke 0 to 2; mine floods Anvil 1 to 3, Glen 1 to 2, Ledger 0 to 2, Smoke 0 to 3.

## Part 1 built (V-305)

- **Built:** module `src/engine/workings` (props, cave-ins, mine floods), dials `seasons.json` `under`; land `fallwork.ts` puts digging through a fall before all other mine work and holds mine work where a flood stands. The rules as built are V-305.
- **Left as defaults:** the prop's log is taken from the nearest stack the digger can reach, even one someone is fetching; renewing takes no miner's time (the most skilled living miner is named); a stretch dug unpropped is never propped later; a fall inside a store (a cellar) never happens, so no goods are buried; floods by rain take only metal shafts that are sinking or sunk (a cellar's stair and spent shafts do not flood); cut-off people are not fed or searched for, they wait for the dig.
- **Measured on picker valleys (this build):** two years, tiles dug below / props set / falls / long wet spells that flooded shafts: Anvil 273 / 51 / 0 / 4 (both shafts each time); Glen 64 / 12 / 0 / 1 (three shafts); Ledger 50 / 12 / 0 / 0. Anvil over five years: 502 / 94 / 0 / 12, with 37 renewals of rotted props and no groundwater broken into. Logs were held whenever a tile was dug, so no stretch stood unpropped, and the miners renewed every rotted prop in live workings: no tunnel fell in five years (the mock-up estimated 2 to 5 in ten). Falls wait for a shaft left spent with its props rotting, or a valley short of logs. Floods run well above the estimate (Anvil 1 to 3 in ten years): every long wet spell floods every open shaft. Both are 6F balance questions.

## Part 2 built (V-306)

- **Built:** map `deepFace`, mine `aditAt` (tried before `siteBy`), table `adit` and `isAdit`, land `shaft.ts` `driveOn` (stairs, no ladder), land `gather.ts` face quarrying. The rules as built are V-306.
- **Left as defaults:** an adit's stair goes straight down at the mouth, not sloping into the hill; a face is cut one tile at a time and only on the surface; quarriers do not prop what they cut; an adit's mouth may be entered from any side the band can reach, marsh or scree included (a shaft's site must be plain, dry ground); an adit plan can be sent back like a shaft's.
- **Measured on picker valleys (this build):** two years, adits planned: Anvil 0, Glen 2, Ledger 1, Smoke 2 (Anvil's seams lie in shallow faces, so it still sinks shafts). One year, faces cut for stone: Anvil 9 (from day 1), Glen 17 (from day 89), Ledger 0.

