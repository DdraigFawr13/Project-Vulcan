# lives

Everyone's life in short, and who to follow next (8P Slice 6).

Detail: `docs/SOMEONE_TO_FOLLOW.md`.

- **Public API:** `index.ts`: `livesSystem` (every minute, last), `lifeStory(world, content, person)` (the opening line, then each season's weightiest moments and how many it had; nothing when none is kept), `momentsOf` (every told moment, oldest first: line, tick, words, weight), `nextAfter(world, content, person)` (up to three to follow after them, each with why and its line), `mostToTell(world, content)` (the living grown-ups with the most moments, for the first season's recap).
- **Content:** `lives.json` (schema `schemas-lives.ts`, cross-checks `validate-lives.ts`): `moments` (which ledger line is whose moment, its weight and words), `dark` (each dark path from opening to end), `opening`, `next`, how many a season, how long kept.
- **Kept (`keep.ts`):** each new line goes on the life of whoever it happened to: the first entry that fits each person. A secret is never kept about a child (V-390). The living all have a life, from the first minute or their first midnight; the dead and gone lose theirs after `keepDays` without a moment, unless a byname, song, carved stone or turning point is about them, or the Fair Folk may yet send them home.
- **Told (`tell.ts`):** words are made when read, from the line's own data, so the save holds only line ids. One event is told once: an entry's `under` names the lines it gives way to within `foldDays` (`dark.ended/elder` names a dark path's end). A secret that ended, or was cut by death, with the valley none the wiser says so.
- **Next (`next.ts`):** one from each tie in turn: partner, child or parent; killer or heaviest memory that isn't grief; master or pupil; whoever grieves most. Living grown-ups only.
- **State owned:** table `life` (`person`, `came`, `lines` beside `defs`, `known`); state `seen`.
- **Invariants:** no dice, no ledger line, no command: whom the player follows is a setting of the page, never in the save (V-015, V-041). The lines a life holds keep their words and causes past the seal (`sim/step.ts` `HELD`, V-177).
- **Tests:** `lives.test.ts`. `npm run life -- <seed>` prints every life of a game.
