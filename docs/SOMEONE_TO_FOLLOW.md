# Someone to follow (Phase 8P Slice 6)

Detail for Slice 6 of `docs/phases/PHASE_8P.md`: following one person, the life page, who comes next and the founders' faces. Mock-up measurements, the answers (V-420), the rules and what the build must settle.

## Mock-up (2026-12-24)

Round `questions-p8p-s6-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; page https://claude.ai/artifact/SM9iVxAxdw97mZdGGA93me. Recommendations taken as the answers (Morgan 2026-12-23: "Go with all as recommended"); the round stays open for changes. Runners, data, pictures and the face marks' paths: project files `vulcan/p8p-s6-mockup/`.

Measured on main `277c3f9`, one run each with no input, one founder followed to their death.

| | Anvil 1 | Smoke 2 | Tallow 1 |
| --- | --- | --- | --- |
| Followed | Uzgoth | Rurikin | Stena |
| Died on day | 274, wolf bite | 471, flux | 534, killed by Vigil |
| Alerts until then, naming them | 90, 23 | 159, 53 | 169, 48 |
| Big moments | 14 | 28 | 33 |
| With no alert naming them within the hour | 5 | 14 | 15 |
| Told at three a season | 10 | 18 | 18 |
| Moments whose words were already sealed away | 3 | 7 | 14 |
| Offered next | Gorek (ran and left him), Zharra (rival), Throkk (grieves) | Kolbur (husband), Skafar (master), Brokin (friend) | Thornar (wife), Vigil (killer), Stenvald (once his pupil) |

- Big moments for everyone in the valley by those days: 41, 84 and 149, about 6, 14 and 26 KB as JSON (an estimate; a saved world is about 5.8 MB). Founders had 2 to 33 each.
- Lives can be thin: Hrakmar had two moments in nine months.
- Faces: in 24 valleys, 17 of 240 founder pairs, in 7 valleys, had the same face but for a shade of skin or hair.
- Found on the way, not part of this slice: the song "Uzgoth and the Wolf of Deepwinter" is sung as if he "only just got away", though he bled to death a day later.

## Answers (V-420; recommendations)

- **q1 Whose life is kept:** everyone's, in short, from the day they come. This changes the spec, which held only the followed one's lines: that would leave holes in a life picked up later, and make the save depend on a page setting.
- **q2 News line:** among the unread, deaths and attacks, then news about the followed one, then the rest by newest. The count still covers all.
- **q3 At their death:** the life page opens by itself, once, with who comes next at its foot. If the player set deaths not to stop time, it waits behind the news line.
- **q4 The telling:** by season, up to three moments each, the weightiest, each with its "why?".
- **q5 Suggesting someone:** once, on the first season's recap, up to three people with the most moments. Before that nobody is followed unless the player taps Follow.

## Following

- One person at a time, stored on the device per valley as `src/ui/pins.ts` does. Never a command, never in the save (V-041). Pins stay.
- Two patches on the person's first page, under Thinking: "Follow" ("Following" on ember while on) and "Her life so far".
- In the band: first after those who need the player, an eye mark in the pin's corner, the name in ember. The eye replaces the pin mark on that one.
- Quiet moments about them join the news line and the Alerts page, where their news is a group at the top. They never stop time.
- The season's recap tells of them first, in up to three sentences.
- Away or outlawed: still followed. Gone for good, or taken by the Fair Folk: the life page opens as at a death, and the player may go on following one who is awaited.
- A child may be followed. No page shows a secret about a child (V-390).

## The life

- **Kept.** A row per moment for each person, holding its line as `annalLine` does (V-177), so its words and "why?" outlast sealing. Written by the engine from content: each ledger kind with its weight and its words. Independent of who is followed.
- **Which kinds.** First set and weights: `src/teller.mjs` in the project files. A partner's or child's death belongs in both lives. One event told by two lines is told once (a wolf and its bite; elder by gifts and elder).
- **Whose moment.** Only the one it happened to: `gift.seen` names the witness too, and must go to the caster.
- **Told** in short past-tense sentences with the day; a secret that ended untold says so. The opening line is people, home, and founder or how they came.
- **The dead.** The page keeps their ties and wounds under the life; "last lines" goes. The notable dead (named in a turning point, a song, a carved stone or a byname) keep theirs for good, read from the grave; what others drop is the build's call, measured.

## Who comes next

Up to three living grown-ups, never a stranger, in this order and one from each while they last: partner, grown child or parent; the heaviest living memory about the dead that is not grief (ran away, passed over, a feud, shamed) or their killer; master or pupil; then whoever grieves most. Each says why in one line from its cause. "Follow nobody for now" closes the list.

## Faces

Each founder is dealt one mark no other founder in the valley has: face paint in two or three patterns, freckles, rings, a headband, a white streak. A picture only, worked out from the valley and the founders' ids as `dressed` works out clothes, never saved, seen in the band, on pages and on the map's zoomed-in heads if it reads there. None looks like a wound: the game has real ones. Two people of one valley's founding never share a face.

## The build must settle

- Split if over 1,200 lines (VR-58): the engine's kept lives first, then the screens and faces.
- Tests: the same seed gives the same ledger and save with and without following; every told moment opens its "why?" a year later; no secret on a child's page; on 24 valleys no two founders share a face.
- Sizes: the save's growth and the time of a town year with lives kept, against main.
- Morgan signs off one followed life on one page (the slice's done-when).

## Build: the engine (V-421)

`src/engine/lives/` and `lives.json`; `npm run life -- <seed>` prints every life of a game with no input.

- **One row a person, not a row a moment.** A life is a row with the line they came by, its moments' lines and which content entry made each one. It holds its lines as `annalLine` does. Words are made when read, so the save holds line ids only.
- **Whose moment.** An entry names the line's first, second or third actor, all of them, the rest but the first, or the first's partner, parents or children. A partner's, parent's or child's death is in both lives. An entry can give way to another within two days (the bite to the wolf, burying a wife to losing her, leaving by the road to camping in the woods).
- **Children.** A secret is not kept at all about anyone not grown for their people or under 18, so no page can show one later; nor is the end of a dark path that opened before then.
- **Secrets.** Each dark path has its opening and ends in words of its own. One that ended, or was cut by death, with the valley none the wiser, says "and nobody ever knew".
- **The dead.** Kept a year (336 days) after their last moment; for good if a byname, a song, a carved stone or a turning point is about them. A song or stone made after that year finds no life to keep. One the Fair Folk hold is kept while awaited.
- **Who comes next** also names a killer ahead of any memory. Memories that only say who someone was (married, taught, lost) are not offered as a reason of their own.
- **For the screens:** `lifeStory`, `momentsOf` (the news line and Alerts ask it for the followed one's newest), `nextAfter`, `mostToTell`.

Measured with no input, against main `dff1510` on the same machine:

| | Anvil 1 | Smoke 2 | Tallow 1 |
| --- | --- | --- | --- |
| Moments kept by day 504 | 69 | 82 | 135 |
| The rows holding them | 0.9 KB | 1.0 KB | 1.8 KB |
| Old lines kept whole, all systems | 148 KB (main 142) | 213 KB (main 228) | 305 KB (main 310) |
| Simulating 504 days | 209 s (main 213) | 255 s (main 245) | 252 s (main 243) |

- Those runs shared the machine, so the times say only that nothing got clearly slower.
- For the first 168 days Anvil is line for line as on main. Life rows take numbers from the one entity counter, and a song's title and a pupil's bench are picked by such numbers, so small differences come in later and the valleys drift apart. Nothing in a life moves a person or a die.

## Build: the screens (V-424)

On the page `src/ui/follow.ts` (who, kept on the device), `following.ts` (wiring) and `lifepage.ts`; in the worker `followview.ts` (its words) and `faces.ts` (who gets which mark, drawn by `src/render/folk/facemarks.ts`). No content changes, so valleys saved since V-421 still open.

- **When the page opens by itself.** At a death that stopped time; at a leaving or a taking, whether or not time stopped, as those only slow it. It opens then or not at all: during a jump, with a season's page open, or after a reload it waits, and the news line says "read their life".
- **What a jump stopped for** stands in the news line over an older unread death, so the line says why time stopped, until play goes on; a newer death comes first.
- **Deaths and attacks only** head the news. A bad wound or a fever stops play as a death does, but stands among the rest, or one rock fall would hide the followed one's news for seasons.
- **Whose news.** A line that names them, or a kept moment of theirs that does not (a wife's death).
- **Alerts** shows all their unread news on top, or their last line when none is unread, so an old story never hides a new death.
- **Asked once.** The first recap in a valley with nobody followed suggests up to three; following anyone before that counts as asked.
- **Another game of the same valley** keeps the one followed if they are in it, and drops them if not.
- **Faces.** Seven marks: paint in bars or a diamond, a band of soot, freckles, ear rings, a headband, a white lock (only on dark hair). A headband takes the place of a hat.
- Tests: `follow.test.ts`, `followview.test.ts`, `faces.test.ts` (one band dealt for 240 valley seeds; 24 valleys made in full on 2026-12-24 had no two founders alike), `tests/browser/follow.spec.ts`.
