# Magic on screen, part 1 (Phase 7 Slice 5)

Detail for Slice 5 of `docs/phases/PHASE_7.md`; the design is `docs/MAGIC.md` (V-320), shown for the gift (`docs/THE_GIFT.md`, V-325, V-328), learning (`docs/LEARNING_MAGIC.md`, V-330), spells (`docs/SPELLS_AT_WORK.md`, V-332) and magic seen (`docs/MAGIC_SEEN.md`, V-334). This file holds the taste board, the mock-up's measurements and the answers (V-338).

## Mock-up (2026-12-15)

Round `questions-p7-s5-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/3RpBdRC2SMxDLQpqUdhkeS. Recommendations taken as answers (Morgan 2026-12-14 21:29 UTC, "Continue with your recommendations"); the round stays open for vetoes. A fresh reviewer read the page; taken (spell counts and the second spell set by V-330 q2, what "Known" means, the Watch rule kept in the sample lines, the portrait mark moved off the hurt badge and given its own shape, the burnt-out kept on the dark paths' place, the map glint dropped as Slice 9's, the Gift's words for every setting, the spec's 42 px corrected to 44); not taken: the "why?" buttons' size (the game's existing button, unchanged here). Source: `/mnt/project-files/vulcan/p7-s5-mockup/` (`scenes.py` and `scene.cjs` draw the new parts into the live game, `gen.py` and `body.html` the page, `round.py` the round).

- **Taste board (VR-56):** one fragment (the gift heading, two spell lines, a Gifted face) drawn four ways: gilt, ink only, ember glow, six school colours.
- **Screens:** the live game (`tallow`, valley 1, v7.339 to v7.341) at 390 px with the new parts injected: Vigvald's sheet secret (year 1) and known (year 2, a frost), the Strange ways page at Watch, the Ledger. Each at the sheet's real 39% height, plus each sheet unrolled. Checked by script at 390 px: no sideways scroll, no text under 11 px, sheet 39%.
- **Measured** by the Slice 4 mock-up's runs (main `27f1c0e`, the gift built; `anvil/1` and `smoke/2` 3 years, `tallow/1` 2.5): 66 people lived there (6, 27, 33). Gifted only in Tallow: Vigvald (life, 6), Torfa (mind, 4), Eir (earth, 6). Faint 1, 8, 16. Knack lines a year 0, 6, 15. Strange ways: Anvil Welcome, Smoke and Tallow Watch from day 1.
- **Found:** most valleys show no gift section at all; three Gifted among 33 people is the most seen, so a portrait mark is how the player finds them. The game already draws a dark-path diamond top left of a face and the hurt badge top right (V-263 q6). Six person tabs already fill 390 px. The live Tallow sheet's Doing now and Thinking take about half the 39% sheet, so a section on a tab shows two or three rows before it scrolls.
- **Estimated (not measured; nobody casts yet):** every row after year 1 and every spell line in the pictures, worded from V-330 to V-334.

## Answers (V-338; recommendations)

- **q1 The look: gilt.** A gold-leaf school mark (`#d4ac3c` leaf, `#6b4f12` outline, with a dark outline on oak) beside the gift, before spell lines and on a Gifted face; a new colour in `docs/UI_STYLE.md` for magic marks only, never text. Ember stays "on". Amends V-037's token list.
- **q2 Where the gift sits:** at the top of the Skills tab, with the dark paths' Secret or Known tag; Doing now names the work of the gift.
- **q3 Portrait mark:** every Gifted or stronger, secret or known: the school mark at the face's lower right, hollow while secret, filled once known.
- **q4 The Strange ways page lists** only the Gifted the valley knows of, with how many fear them or think well of them and any naming at the moot; a secret Gifted shows only on their own sheet.
- **q5 Spent:** the gift section stays, saying the gift is gone and what it was; the portrait mark is taken off; the burnt-out story stays on the Memories tab.

## Defaults (the round's veto list; blank means each stands)

- Gilt joins the style guide for magic marks only; ember stays "on".
- Six school marks: flame (fire), drop (water), hill (earth), wind (air), leaf (life), eye (mind); a diamond for magic in general (the Gift's words on the Laws page).
- "Known" means the valley holds a tale of the person's magic (a sign or spell seen and told); being found out under Drive out is separate, and the law's page says so.
- The gift section's rows: Gift, Came (why they have it), Taught (and the way to the next spell), Spells (casts left today), Cast (counts and overcasts), Secret or Known (who saw, how many fear or think well), Burnt-out step.
- A faint gift is one row with its knacks and no tag; no gift, no section.
- A Gifted child's section says their signs make tales, never an accusation, and under Drive out shows the year's grace (V-334 q5).
- The burnt-out keeps the dark paths' place (the line under Thinking, the Memories block, the top-left diamond); the gift section only names the step.
- Spell lines carry the school mark; lines about magic seen or heard at the moot carry none.
- The Strange ways page shows the Gift's words for the setting in force, from content: Welcome, "The Gifted cast openly and may teach"; Watch, cast at work only at home, outside it only with a life at stake, a spell seen outside heard at the next moot (a warning, then cast out within the year); Drive out, found out once half the grown-ups fear them, heard and cast out, with spouse and children if they go, never a child alone.
- On a day someone cast, their Rest row names "spells" among what moved it.
- Every word and number on these screens is read from the worker's views of engine state (fear counts from beliefs, Known from tales); the screens work nothing out (GAME-02).

## Done when

Each part reads at 390 px with taps at 44 px or more (V-077); nothing on screen recomputes a rule; a secret Gifted's mark and section show to the player only, and the Laws page names them only once known.

## Build (V-346)

Built on the gift (V-328), learning (V-336, V-339) and spells (V-341, V-342, V-345), before Slice 4.

- **Gilt:** tokens `--gilt-leaf` and `--gilt` (`src/ui/tokens.css`, `docs/UI_STYLE.md`); the six school marks and the diamond are inline SVG (`src/ui/giftmarks.ts`).
- **The gift section** (`src/worker/giftview.ts`, `src/ui/giftrows.ts`; words gift.json `sheet`): at the top of the Skills tab. Gift, Came, Taught (with lesson hours), Spells (casts left today of the tier's most, engine `castsToday`; the rest a cast costs), Cast (counts, overcasts), Secret or Known, Burnt-out step. A faint gift is one row; a spent gift keeps a Gone row and loses the face's mark.
- **Known:** a living person other than them holds a tale in gift.json `sheet.tales` (today `gift-sign`) about them; the row gives the month first heard, the tale's words and how many hold one.
- **The face:** the school mark at the lower right, hollow while secret, filled once known; the slot's label says "Gifted (secret)" or "(known)".
- **Spell lines:** ledger lines of `sheet.marked` events carry the caster's school mark (`LedgerLine.mark`); lines about signs or the moot carry none.
- **The Strange ways law** lists the Gifted the valley knows of, a row each with the tale and why?; a secret Gifted is never named.
- **Waits for Slice 4's engine** (not built yet, so not shown rather than guessed, WS-06): how many fear or think well of a Gifted, a naming at the moot, the Gift's words for each setting, the Drive out grace year, and the Rest row naming spells. Slice 4's build adds them to these rows.
- **Tests:** `src/worker/giftview.test.ts` (secret, known, faint, spent, the list, spell-line marks); `tests/browser/gift.spec.ts` (Tallow's founder Gifted at 390 px: the hollow mark, the Skills section tagged Secret, the Laws list naming nobody).
