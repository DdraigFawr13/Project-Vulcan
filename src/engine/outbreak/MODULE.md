# outbreak

A sickness that goes through the valley, from one first case (P8 Slice 6).

Detail: `docs/FIRE_AND_FAMINE.md`.

- **Public API:** `index.ts`: `outbreakSystem` (hourly, after blaze, stream `outbreak`), `foulDrink` (care `foul.ts`), `outbreakNow`.
- **Content:** `outbreak.json` (`OUTBREAK_SCHEMAS`, schemas-outbreak.ts); `cards.json` `outbreak`; tale `outbreak`; events `outbreak.*`; memory `sickness-year`.
- **Begins (`begin.ts`):** a due `outbreak` threat (story, cause `crowd`: a house with more sleepers than places, or water drunk foul lately) waits for a real first case: a newcomer from a neighbour with sickness on record, whoever stands by its cart, whoever drinks foul water, or one asleep in a crowded house.
- **Runs (`system.ts`):** by the health system's own rules for that illness, `catching` times likelier (health `likelier`), and `over` times that in a crowded house. Over when nobody is ill and `ends` days bring no new case.
- **State owned:** table `outbreak`; state `foul`, `foulLine`.
- **Invariants:** no child dies in one (never grave, nursed first); one at a time; draws only from `outbreak`.
- **Tests:** `outbreak.test.ts`.
