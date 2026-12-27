# Legends (Phase 8 Slice 11)

Detail for Slice 11 of `docs/phases/PHASE_8.md`: a page for a tale, the hall wall, a list of tales and of the dead. The look is `docs/UI_STYLE.md`. It builds on tales and songs (V-140), the chronicle (V-191, V-204), carved stones (V-327, V-337, `docs/DEAD_LAW.md`) and lives (V-420, V-421, V-424). This file holds the mock-up's measurements and answers (V-446).

## Mock-up (2026-12-27)

Round `questions-p8-s11-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/GKjFnMiaeh81E2sWm3SJAL (a tale's page, the hall's page with its boards and the Legends tab, drawn into the live game at 390 px). Recommendations taken for q1 to q3 and the defaults; the round stays open for vetoes. A fresh reviewer's findings were all answered in the design, the page or its stated limits. Scripts, data and pictures: project files `vulcan/p8-s11-mockup/`.

What stands today (main `7de879b`):

- **P8.8's test already passes.** Every chronicle sentence keeps the lines it cites: 900 sentences in the runs below, none without a line, every cited line still whole. The page shows one "why?" a paragraph, not a sentence.
- **Truth beside the tale** shows only on one person's Memory page. "What people say" sets two tellings side by side (`say.both`) and never says which is true.
- **Lives** exist for everyone, reached from a grave; nothing lists the dead.
- **Carved stones** stand by the green, at their true words. Passing one revives the tale, but whoever holds a bent version keeps it.
- Not built: anything on the hall wall, a list of tales, a page for one tale.

Three valleys, 1,008 days, settings left alone. The wall rows apply q2's rule to the finished runs (`data/wall2.py`):

| | `anvil/1` | `smoke/2` | `tallow/1` |
| --- | --- | --- | --- |
| Tales begun | 290 | 160 | 211 |
| Told a bent way by someone | 290 | 159 | 207 |
| Bent in the version most tell, last look | 87 | 71 | 59 |
| Songs, stones, bynames | 10, 3, 11 | 8, 3, 9 | 7, 1, 5 |
| Boards on the wall | 9 | 7 | 7 |
| Boards whose tale most told bent that day | 5 | 7 | 5 |
| New hall | none | day 943 | day 851 |
| Buried, living at the end | 3, 20 | 1, 18 | 0, 12 |

**Big tales hardly ever die out:** nearly every living person still told each wall tale at the last look. So "nobody tells it any more" can't be what frees a place or leaves a board behind; the count of tellings is.

## Answers (V-446; recommendations, round open)

- **q1 Whose words:** the carver's own version, true or not. The carver is the best hand at crafting among the grown-ups who tell it. The board keeps those words if the carver's telling changes later. Stones stay true, so the two can disagree, and newcomers learn whichever they meet: a wall teaches its carved version, a new exception beside V-337's stones.
- **q2 What earns a place:** at a season's end, at most one: the weightiest big event of the last 336 days that over half the grown-ups tell, not the last board's kind if another will do, and not on the wall already. Big: a death, famine, hungry winter, beast's attack, fire, outbreak, feud, great brawl, raid, dragon, great work, a hard season, a leaving. Weights are content.
- **q3 The hall moves or burns:** the three most-told boards go to the new hall; the rest stay on the old house, where those who live there still see them. A fire takes the boards of a hall whose walls burn; stone walls keep them.

## Defaults (the round's veto list; blank means each stands)

- **A tale's page:** the words most tell and how many tell them; what happened; how it grew (each new version's first telling, the song, the stone, the wall, dated with the year, each with "why?"); where it stands. It opens from the chronicle's "What people say", a person's Memory, a stone, a board and the list. It always shows the truth.
- **Legends**, a fourth tab in the ledger (Lines, Chronicle, Legends, Trips): tales in a song, on a stone, on the wall or in a byname, most told first; then "Our dead", everyone who died here with a line. A full life only for those V-421 keeps. People who left are not in it. Empty: "Nobody has died here yet."
- Nobody orders a carving (V-041). It takes a few free evenings and costs nothing.
- One board a wall tile: 11 places in a cottage hall. When full, a new board goes over the least-told one. The hall's page shows the three newest, and a tap opens the rest.
- At moots and feasts, once a season, boards bring their tales back to those there; the person shown feels proud or stung, as for a byname. A little beauty.
- No child's death, hurt or secret is carved or has a tale page (V-250 q6, V-390).
- A burned or covered board stays in Legends with how it was lost.
- In the chronicle each "why?" groups its lines by sentence.
- Pictures are drawn by code, one a kind and version ("a pack", "a wolf"). On the map, a small mark on the hall's wall.

## Sample to repeat

`smoke/2`: day 279, one wolf went for Skafdin, Skafar drove it off, a light bite. Two days on Kolbur told it "only just got away"; day 282 Brokin's song had a whole pack; by day 300 nobody told it true. The stone of day 335 is true and moved nobody. The rule carves it on day 419, by Skafar, as a pack; 9 of 10 tell it so.

## For the build

- `marks` gains a wall table (story, version, carver, place, line, season), a wall flag and weight in `tales.json`. `recall` takes the carved version for a board, the truth for a stone.
- A story keeps the first line at which each version was told, for "How it grew".
- **A story row goes when nobody holds it:** keep one that a board, stone, song or byname cites.
- UI plus engine: split them if over 1,200 lines (VR-58). `src/ui/MODULE.md` is at its size cap.
- Seen on the way: a stone's line sits under the recap heading "Who we lost"; `smoke/2`'s first year tells one tale twice in "What people say".
- Test: a board says its carver's version at the carving; newcomers learn it; a stone still teaches the truth; no child's tale; the new hall takes three; a fire takes timber boards only; every "why?" on the page opens a whole line; 390 px with the longest title.
- Measure: how many hold the true version with and without the wall, same seeds. Guesses to tune: one a season, over half, three boards, the weights.

## Build, the wall (V-449)

Part 1, the engine. As designed, with these choices where the design was silent:

- **Begun on a season's last day at 17:00**, three free evenings, one board on the go at a time. The version and the words are the carver's on the evening it is hung. A carver who dies, leaves or forgets the tale is followed by the next best hand.
- **A tale names a child** when a child's name stands in any of its versions or song titles (`story.young`, set as the tale begins): never carved, no page. That also shuts out a famine that took a child.
- **Not on the list:** floods, a walled cave, a fall in the mine, an elder's death as a turning point (the death itself is), a lost lean, a broken promise, a lost art.
- **Reading:** once a season an awake person inside the house recalls its boards and learns the ones they never heard as carved. Stones still teach the truth. Their Memory page says they learned it from the hall wall, not that they saw it.
- **A fire** takes the boards when most of the walls are down.
- **At the season's first moot or feast in the hall** everyone there goes over them. The one a board shows feels by their byname in that version, else as the tale's `feel` says; both sides of a feud or a brawl feel it.
- **Beauty:** a point for every three boards.
- **Story rows** keep the first line of each version (`first`) and stay while a song, byname, stone or board tells them; the lines they cite keep their words.
- A stone's line moved from "Who we lost" to what was built.
