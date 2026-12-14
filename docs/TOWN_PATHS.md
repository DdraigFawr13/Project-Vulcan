# Town paths (6E Slice 6)

Detail for Slice 6 of `docs/phases/PHASE_6E.md` ("town paths and the world"); the design is `docs/DARK_PATHS.md` "Town paths and the world (Slice 6)" and "More paths" (V-250, V-252). This file holds the mock-up's measurements and answers (V-319).

## Mock-up (2026-12-14)

Round `questions-6e-s6-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/Bf1gMdFcGJdFqsb6ufs1VM. Recommendations taken as answers (Morgan 2026-11-28: mock-up forms take the thread's recommendations; round left open for vetoes). Source, runner and data: `/mnt/project-files/vulcan/p6e-s6-mockup/` (`data/run.mjs` the runner, `data/an.py` the tests, `gen.py` the page, `round.py` the round).

- **Measured (main `aea17b9`):** Anvil 6 years, Smoke 2, Tallow 3 with the levers left alone; Anvil 3 and Tallow 2 made hard and hungry (runs of about 45 minutes; Smoke's year 3 stopped unfinished at 24 minutes). "Hard and hungry": Punishment Flogging, Killing the gallows, Rations short, Feasts few, set on the first tick.
- **Proposed tests applied to the runs (estimate):** left alone, Anvil and Smoke meet none; Tallow meets the lawless test in year 3 (63 takings, none punished; the group "The Locked Doors" asked three times for Extra work). Hard Anvil and hard Tallow meet the hard test in year 1; hard Anvil the tight-fisted test in years 2 and 3 (Zharra's hoard, hungry asks to shut the Strangers law, every stranger turned away); hard Tallow the feuding test (the feud turning point between Thornar's and Ketvald's houses, 8 then 35 brawls). No run met the emptying test.
- **Never happened in any run:** a cult, a prophecy come true (6 prophets, every prophecy that came due failed), an accusation the moot agreed with (2, 0 agreed), a killing, the Lord law at Defiant, a bully. So the cult, pilgrim, witch-hunt and free-valley towns cannot start on today's game.
- **Not measured:** the spec's ten years on six valleys, endings, and the world's answer (lord's favour, traders, strangers): big valleys run 9 to 20 minutes a year here.
- **Findings for the 6E balance check:** prophecies never come true; the coward opens in waves (8 in Tallow's third year within about four months, each "since running and leaving" someone); groups asking for law changes form and break up within days under hard laws (hard Anvil 70 formed, 65 broke up in 3 years with 3 to 4 living); Anvil grows slowly (13 living after 6 years) and turns away 14 of 19 strangers under Strangers: when needed.

## Answers (V-319)

- **q1 Each town path has its own test.** Read from the valley's record and looked at on each season's first day, not the first plan's "a person's path gathers a share of the grown-ups, or a faction holds the elder's seat two years" (never met in the runs: no person's path gathers a group, and elders are chosen by trust).
- **q2 The hard town.** The Punishment law at the stocks or harsher (stocks, flogging, branding, cast out) for a year while a faction asking it softer is let stand. Ends when the law is eased below the stocks, or a quarter of the valley has left. The bully's way waits for bullies.
- **q3 The lawless town.** Takings go on (5 or more in the season), a theft-and-blows trouble asked for a harder Punishment law, and the law stood at None a season after. Ends when the law is set harder or a season passes with no taking.
- **q4 The grave-robber moves to Slice 7**, with the dead law; Slice 7 decides what is buried with the dead, by faith (nothing is today: searched `src/` and `docs/` for "grave goods", "buriedWith", "gravegoods", "grave-goods", none).
- **q5 A town path never sets or locks a law.** It leans how people weigh laws and what they do (no petition against the Punishment law in a hard town; the honest think of leaving a lawless town; each feuding house on its own side of the green; a tight-fisted town's newcomers' kin stop coming); every lever stays the player's (V-041).
- **The other tests:** the tight-fisted town: strangers came (3 or more) and none stayed in a year while a miser path is open or a hunger trouble asks Strangers: closed that year; ends when strangers stay again. The feuding town: a feud turning point (6U, V-298) between two living households and 5 or more brawls in a year; ends after a year with no brawl between them or when one side leaves. The emptying town: a peak of 6 or more living, a quarter fewer now, more leaving than staying in the year; ends when the valley grows again. The cult town (a cult's share of the grown-ups at `town.share`), the pilgrim town (a prophecy come true), the witch-hunt (an agreed accusation each season for a year) and the free valley (the Lord law at Defiant a year, or sheltering an outlaw camp) keep the design's wording.

## Defaults (the round's veto list; blank means each stands)

- One town path at a time; another whose test is met waits until the first ends. A path holds at least a season before it can end.
- Its epithet ("Tallow, the hard town") is content; a ledger line now, on screen (top bar, recaps) in Slice 8.
- Built in two parts: (1) the frame and the hard, lawless, tight-fisted, feuding and emptying towns; (2) the cult, pilgrim and witch-hunt towns, the free valley, and the world's answer with strangers on a path. Each part splits again over 1,200 lines (VR-58).
- A child grown in a town path keeps its mark when grown (a feud's grudge, fear of the stocks, a cult's faith); a child is never harmed, targeted or punished by one (V-251 q7).
- Strangers already on a path (a fugitive, a heretic, a deserter) come only through the Strangers law with a reason from the world, at most one a year (a guess to tune).
- The world answers: the pedlar skips a cult town one visit in two (a guess to tune); the lord's favour falls for a free valley or a known killer left unpunished; fugitives and heretics seek out a free valley or a cult town. The light-fingered sells what they took to the pedlar's cart.
- The runs' findings above go to the 6E balance check, not this slice.
