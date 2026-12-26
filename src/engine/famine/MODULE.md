# famine

Days with nothing left to eat, and what they take (P8 Slice 6).

Detail: `docs/FIRE_AND_FAMINE.md`.

- **Public API:** `index.ts`: `famineSystem` (hourly, after outbreak, stream `famine`), `yieldsFood` and `eatsSeed` (people `mind.ts`). Whether one lasts: goods `famineNow`.
- **Content:** `famine.json` (`FAMINE_SCHEMAS`, schemas-famine.ts); `cards.json` `famine`; tale `famine`; events `famine.*`; memory `hungry-year`.
- **Begins (`system.ts`):** nothing to eat in the valley (needs `foodLeft`, seed corn aside) at `hour` for `bare` days running, not long after a hunger trouble (colony). Ends after `ends` days with food in store for `enough` days; scraps do not end it. Never a storyteller threat.
- **Takes (`toll.ts`):** a grown-up with an empty belly most of a day has gone a day without; each such day weakens them (health `weakBy`: work, healing, catching sickness). Long without, the weakest may die, at most one a day, and one with kin elsewhere and none here may leave (defy `leave`).
- **Shares (`share.ts`):** grown-ups leave scarce food to a hungry child; all but the careful eat the seed corn.
- **State owned:** tables `famine`, `hungry`; state `seen`, `trouble`, `troubleAt`, `bare`, `fed`.
- **Read by others as data:** health (`hungry`), band (nobody new stays), card.
- **Invariants:** no child is weakened by hunger or dies of it; a valley with food never has a famine; draws only from `famine`.
- **Tests:** `famine.test.ts`.
