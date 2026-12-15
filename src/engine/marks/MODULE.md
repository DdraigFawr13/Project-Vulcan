# marks

Marks on the land (6E S7): gibbet, carved stones, marks that bring tales back.

- **Detail:** `docs/DEAD_LAW.md` (V-327 q3 to q5, "Part 2 as built").
- **Public API:** `index.ts`: `marksSystem` (in `SYSTEMS` after tales, hourly, no RNG; tables in `tables.ts`), `raiseGibbet(ctx, p, line)` (defy `gallows.ts`, after a hanging). `marks.ts` `marksOf(world)` gathers every mark standing.
- **Content:** tales.json `marks` (`near`, `season`, `gibbet` hangs, stands, slow; `stone` item, count, share, day, hour; `kinds` grave, cairn, gibbet, stone, ruin: name, `feel`, `kin`, `grief`, `lasts`); memories `dread-gibbet`, `comfort-grave`, `sorrow-ruin`; events `mark.*`; annals `mark.gibbet`, `mark.carved`.
- **The gibbet (`gibbet.ts`):** the hanged hang beside the green `hangs` days (build `toBury` and health `unburiedHour` read the table as data and leave them), then `mark.cutDown` and the dead law takes them; the empty gibbet stands `stands` days, `mark.gibbetDown`. Defy `acts.ts`: a fresh `dread-gibbet` slows a thief's takes `slow` times.
- **Passing (`pass.ts`, hourly):** an awake person within `near` tiles of a mark not felt this `season` (state `felt#<mark>#<person>`): tales `recall` (held fresh, or learnt from the mark at its truth), the kind's `feel` (kin only when `kin`), the gibbet's `grief` to kin, `mark.passed` citing the mark's line and the story's event. Marks: a grave with a wooden marker, a cairn, a standing gibbet, a carved stone, a ruin.
- **Ageing (daily at 00:00):** a wooden marker falls `kinds.grave.lasts` days after the burial (`mark.markerFell`; it sets the build grave row's `marker` 0); cairns and stones stand for good; a ruin until mended (build).
- **The carved stone (`stone.ts`):** at `stone.day` of the year, `stone.hour`: the most-told story (story `told`) held by over `share` per cent of the living grown-ups, not carved before, if the store has `count` `item`: `mark.carved`, a `stone` row on a free tile in rings round the green.
- **State owned:** tables `gibbet` (person, x, y, line, hung, down, fell), `stone` (story, x, y, line, year); state `felt#…`.
- **Not yet:** a cult's stone, an outlaw camp and a hermit's cell as marks after they are left; the grave-robber (part 3).
- **Tests:** `marks.test.ts` (gibbet a season, dread and grief, cut down, down a year on; a wooden marker falls; a stone carved once and read by one who never heard the tale).
