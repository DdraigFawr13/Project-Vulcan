# Play pass balance (Phase 8P)

Detail for the balance half of "Balance and review" in `docs/phases/PHASE_8P.md`. Decision row: V-426. Runs, runner and table script: `/mnt/project-files/vulcan/p8p-balance/`. Each valley was run once per setting: these are single stories, not averages.

"Default" is starting laws with nothing chosen for two years. "Harsh" is the harsh set of `docs/PLAY_PASS.md`. A, B and C back one aim a season under three promises.

## Before (main `775bde4`)

- **Valleys stayed small because everyone was turned away.** Sickness is on nearly every neighbour's record, so most who came were sick folk: in Smoke all five groups in two years, and all five were refused; in Anvil nine of ten. The sick weighed as badly as an empty store.
- **Laws hardly changed who came.** The pull of a sick or feuding village swamped the law's own pull, so harsh and default valleys met the same people.
- **Stock aims were met the day they were taken:** firewood on day 0, herbs by day 2, clothes by day 2, by carrying what was there or making it once.
- **An open door filled no more beds than a shut one** (2 of 4), and was offered in winter, when few walk.
- **Turning points were rare:** one in two years in Smoke.
- **A hungry valley would alert without end.** The first try, with more people let in, raised 318 alerts in Anvil's first year, 170 of them "the food has run out".

## Changed

| What | From | To | Where |
| --- | --- | --- | --- |
| How the talk weighs sickness | -2 | -1 | `strangers.json` `weigh.sick` |
| Pull of a reason only a law opens | 3 | 5 | `notice.opened` |
| Pull of a quiet village | 1 | 2 | `notice.wander` |
| Pull of the valley's name | 10 | 4 | `draw.name` |
| Open door, on everyone | 125% | 200% | `notice.laws` |
| Turning points a year, by odds | 1.6 | 2.4 | `storyteller.json` `turning.perYear` |
| Firewood, herbs and clothes aims | met at once | counted on the season's last day | `purpose.json` `last` |
| Clothes aim | any season | autumn and winter | `purpose.json` `seasons` |
| Empty bed aim | any season | not winter | `purpose.json` `seasons` |
| Food run out, seed eaten | alert each time | at most one alert in seven days | `log/fold.ts` `FOOD_FOLD` |
| A faction breaking up | alert | ledger line | `events.json` |

A newcomer drawn by a law that speaks to their kind names that law before the open door, which speaks to everyone (`band/abroad.ts` `lawDraw`).

## After

Two years at starting laws, `npm run same`, four valleys (Crow 1 beside the three): fewest turning points a year 0.5 before, 1 after (aim 1, now met); ambitions failed in life 33%, then 38% (aim 23 to 43%, met); nothing to do, worst valley, 4% then 7% (aim under 15%, met); story order match, highest pair, 0.88 then 0.89 (aim 0.6, missed before and after).

| Aim (spec) | Before: Smoke, Tallow, Anvil | After | Met |
| --- | --- | --- | --- |
| Year-1 alerts, default (80, 60) | 77, 55, 70 | 79, 55, 69 | yes |
| Year-1 alerts, Smoke harsh (300) | 289 | 289 | yes |
| Arrivals shared by harsh and default (at most 50%) | 60%, 71%, 50% | 40%, 50%, 20% | yes |
| Turning points in two years (at least 1 a year) | 1, 3, 2 | 2, 4, 3 | yes |
| Year-1 pauses that carry a choice (70%) | not measured | 77%, 91%, 80%; Smoke harsh 65% | default yes |
| Cards in year 1 (6 to 12) | not measured | 10, 10, 8; Smoke harsh 11 | yes |
| Choices with a result "why?" reaches (50%) | not measured | 90%, 70%, 88%; Smoke harsh 100% | yes |

Living after two years at default: 6, 11, 5 before; 12, 9, 17 after. Harsh: 4, 5, 3 before; 4, 6, 1 after.

Aims backed over nine runs (three valleys, A to C): 30 of 42 met. Herbs 9 of 9 and firewood 3 of 3, now on the last day; clothes 5 of 7; homes 4 of 4; empty bed 2 of 2; iron 5 of 8; pupils 1 of 3; spears 1 of 4; tavern 0 of 2.

The rows were measured over the second and third tries. The third added only the clothes aim's last day and quiet break-ups, which leave Tallow's and Anvil's default and harsh stories as they were. The `lawDraw` wording came after all runs; it changes what a newcomer cites, not who comes.

## Left for the phase review

- A town year at 30 people takes about 14 minutes, against 10 (V-425). Going faster changes what people do.
- Story order between valleys still misses 0.6 (0.89, Smoke and Crow).
- Anvil grows fast under promises B and C (22 and 26 living after two years), and in C the food ran out three times on the way.
- Herbs and firewood are met every time they are backed: they now last the season, but may still ask too little. The tavern was never met, and pupils and spears seldom.
- Alerts are limited only for Smoke's harsh year; Tallow harsh raised 359 and Anvil harsh 192. With an aim backed, year 1 raised 45 to 159.
- Test time over budget: `check:all` 305 s of 300, CI core 8.1 and browser 7.0 minutes of 5.

## After the review (V-428, 2026-12-25)

One run each from a frozen copy: a harsh year, or two years with an aim backed each season. Runs: project files `vulcan/8p-review/fixes-runs/`.

| Harsh laws, year-1 alerts | Before | After |
| --- | --- | --- |
| Tallow 1 | 351 | 267 |
| Crow 1 | 256 | 211 |
| Anvil 1 | 181 | 178 |

- Smoke 2 at starting laws: 79 alerts (aim 80), as before.
- **Firewood and herbs by the head:** 5 people are asked for 60 and 30, as before; 9 for 108 firewood, 12 for 72 herbs. Backed 12 times and met 12 times, the biggest at 120 firewood. They cost more work as the valley grows, but are still always met.
- **Not offered when they cannot be met:** no spears aim came in the six aim runs. Beasts hurt someone on Anvil 1 A, Smoke 2 A and B; each had its hall and forge but no ingot in store when the season turned. A tavern came once, after the first harvest home. In three of the six the second spring had no aim to offer.
- **Tests, here on 4 cores:** the quick tier's tests 50 s, then 26 s when the engine has not changed since the last run; every test file 276 s before, 259 s with an empty cache and 207 s with a full one. CI starts empty, so it gains least.
