# Magic design research (quick), 2026-12-14

For the Phase 7 spec (`docs/phases/PHASE_7.md`, `docs/MAGIC.md`). Depth: quick (three web searches and the repos' own content), chosen by the design thread without asking, since Morgan's round asks the forks and this note only informs them. Cost: not measured; estimate under $0.10 (three standard searches).

## Findings

- **Necromancy from a written secret (Dwarf Fortress).** "The power comes from reading a slab or a book that contains the secrets of life and death" and "Corpses must be within the necromancer's line of sight ... to be animated" (https://dwarffortresswiki.org/index.php/Necromancer_tower, community wiki, versions vary). Used: the necromancer may open from a grave-robber's found book, not only grief.
- **Overcasting as a cost (RimWorld psycasts).** Neural heat "builds up when using psychic powers and dissipates"; past its limit it "may cause temporary psychic breakdown and unconsciousness", with no permanent damage (https://mail.rimworldwiki.com/wiki/Hediffs/Royalty/Psycasts/Neural_heat). Used, changed: Vulcan makes the cost a story, so overcasting can end the gift for good (the burnt-out).
- **Cunning folk were told apart from witches.** "Most common people distinguished them from witches, seen as useful rather than harmful"; their work was finding stolen goods, healing and countering witchcraft (https://en.wikipedia.org/wiki/Cunning_folk_in_Britain). Used: the bargain-witch starts useful and turns to curses; a found-out cunning one and a feared witch are different stages.
- **Story Generator rule R-28: no self-taught magic** (`Story-Generator/docs/CONTENT_GUIDE.md`: "Magic must name a school and learn only from `teacher`, `book` or `institution`"). Used: P7.2 and the untaught gift (spec q3).
- **Births (computed here).** Chance a valley has at least one person of 5% odds (humans' gifted or more in `races.json`): 23% of 5 people, 40% of 10, 64% of 20, 79% of 30, 87% of 40; at 2.5%: 12%, 22%, 40%, 53%, 64%; at 1%: 5%, 10%, 18%, 26%, 33% (python, this session). Used: spec q1.

## Not searched

- Official docs and changelogs: none apply (no library or service is chosen).
- Academic folklore sources beyond the one encyclopedia article: quick depth.
- Morgan's other repos' LESSONS on magic: AI-Master-Instructions has no magic; Story-Generator's content guide was read, its history engine's magic was not.
