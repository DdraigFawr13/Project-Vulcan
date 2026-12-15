# cunning

The cunning crafts (P7 Slice 6): the still and its draughts.

- **Detail:** `docs/STILL_AND_WARDS.md` (V-343, "Part 1 as built"); content `cunning.json` (schema `schemas-cunning.ts`, types `core/cunning.ts`).
- **Public API:** `index.ts`: `cunningSystem` (hourly, stream `cunning`, after gift), `canStill(ctx, p)`, `takeUpStill` and `stillMinute` (people `jobtable.ts`: the gift row's takeUp after `takeUpGift`, `what` = `STILL`), `sleptUntil(ctx, p)` (people `mind.ts`: sleeps late after a draught gone wrong).
- **The still (`still.ts`):** a taught, grown Gifted of `still.schools` or a hedge-witch who stayed (`guest` 0), not Tired, goes beside the built still while draughts held plus brewing are under the Draughts plate (work.json `draughts`) and makes the recipe held least whose inputs the store has; `minutes × skilled ÷ (skilled + Healing level)`, practising Healing; inputs taken from the store at the end, the draught laid beside the still, `gift.cast.rest` rest spent (`still.brewed`, citing the still's making and the maker's teaching).
- **Wanted:** build `still.ts` `stillWant` (a carpentry want after the loom): someone who could work it lives there and no still stands or is planned; their room first. Buildings.json `still`: 4 logs and a pot.
- **Fever draught:** care `brewed.ts`: the healer's draught takes one before herbs (herbs' cut and first shortening as before) and the bout ends a day sooner, or one in `wrong` a day later (`still.given`, citing the bout and the draught's line).
- **Sleeping draught (`sleep.ts`, hourly at `sleep.hour`):** each grown-up asleep with rest under `sleep.below`, not burnt-out worn, takes one from the store: rest to the full (`still.slept`); one in `wrong` sleeps until `sleep.till` the next day (state `sleep#<person>`).
- **Events:** `still.brewed`, `still.given`, `still.slept`.
- **State owned:** state `sleep#<person>` (tick). Writes needs' rest and a bout's `ends`; lays and takes items.
- **Invariants:** draws only from `cunning`; a child never makes or takes a draught; draughts are not spells.
- **Tests:** `still.test.ts` (wanted for a taught life Gifted; a draught made with its line; a fever draught given before herbs; a worn sleeper wakes rested).
