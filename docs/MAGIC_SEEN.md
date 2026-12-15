# Magic seen, the hunt and the false Gifted (Phase 7 Slice 4)

Detail for Slice 4 of `docs/phases/PHASE_7.md`; the design is `docs/MAGIC.md` "Magic seen (Slice 4)", "Hunting the Gifted" and "The false Gifted" (V-320), built on the gift (V-328), learning (V-330) and spells (V-332). This file holds the mock-up's measurements and answers (V-334).

## Mock-up (2026-12-15)

Round `questions-p7-s4-1` on the form inbox https://claude.ai/artifact/3uwwnUzqDvnZWWLa2XxfAv; mock-up page https://claude.ai/artifact/HVixbeK3K4agtdcFrAYJPp. Recommendations taken as answers (Morgan 2026-12-14 21:29 UTC, "Continue with your recommendations"); the round stays open for vetoes. A fresh reviewer read the page: 9 findings, all taken (q4 reworded to the spec's "reveres magic or has none", q2 marked as amending V-262, q5 given a grace year). Source and data: `/mnt/project-files/vulcan/p7-s4-mockup/` (`data/run.mjs` the runner, `numbers.py`, `pics.py`, `gen.py` and `body.html` the page, `round.py` the round).

- **Measured (main `27f1c0e`; `anvil/1` and `smoke/2` 3 years, `tallow/1` 2.5, `glen/1` 3):** 66 people lived there (6, 27, 33; Glen 9). Peoples: Anvil Ghor (honoured) and one Dvergar, Smoke all Dvergar (wary), Tallow all Skarn (wary), Glen all Ghor. Smoke and Tallow set Strange ways to Watch on day 1; Anvil and Glen stay at Welcome; in Tallow the Lantern Folk asked the moot for Welcome on day 629. Gifted: only Tallow's three (Vigvald life 6, a founder; Torfa mind 4 and Eir earth 6, newcomers; all untaught); at work they were within 6 tiles of 22, 24 and 23 different grown-ups, all wary. Zealots 0, 4, 6 (Glen 1): 6 accusations at the moot (Smoke 1 of 15, 1 of 16, 1 of 15; Tallow 0 of 5, 0 of 10, 2 of 18), none agreed; the rest found nobody to blame or were talked round. Quacks 1, 5, 4 (Glen 2), nearly all dry within 28 days; Torfa, Gifted, was one. Eir, Gifted and untaught, became a witch-hunter and named Stenmund, who had hunted earlier that year. Every zealot opened after a blight, wolves or lost bees.
- **Found:** with today's agreeing rule (V-262 q6: holders of the blame tale and the zealot's friends) a moot never agrees, so hunts always fail and the witch-hunt town (`docs/TOWN_PATHS.md`) cannot start. Small valleys have no Gifted, so a false Gifted is the magic most will see.
- **Estimated (not measured; nobody casts yet):** every belief, hearing and path stage in the page's sample lines.

## Answers (V-334; recommendations)

- **q1 A spell seen:** a tale whose belief about the caster follows the seer's people's `magic` view: wary fear them as a witch, licensed want the law's leave, respected and honoured think well of them, sacred revere them; twice as strong for the devout; one step softer when the spell helped the one who saw it.
- **q2 Agreeing at the moot:** anyone who fears the named person from a spell or sign of theirs seen or heard of, plus the hunter's friends; the named one's kin and friends never. Amends V-262 q6 (the blame tale alone).
- **q3 Death:** only after a casting out: a Gifted cast out who camps nearby (CRIME.md's outlaw rule) can be found alone in the dark by the hunter, as the avenger's `kill`, heard under the Killing law. The tests shame and chill, never kill.
- **q4 The false Gifted:** in any valley where no taught Gifted casts; among peoples who think well of magic they claim a gift, among wary peoples they sell charms against witches, and the hunt may fall on them.
- **q5 A Gifted child under Drive out:** a year's grace after coming of age, then heard at the moot like any grown-up found out; until then nothing touches the child ("watched" means only that their spells and signs are noted).

## Defaults (the round's veto list; blank means each stands)

- One tale a season per person of a given Gifted's magic; a faint knack is never taken for magic.
- Under Watch a Gifted casts at work only inside their own home, outside it only with a life at stake; a spell seen outside the household is heard at the next moot: first a warning, a second within 336 days cast out.
- Under Drive out a Gifted is found out once half the grown-ups fear them, heard at the next moot.
- Beliefs lean the Strange ways law (fear towards Watch and Drive out, regard against); a Gifted seen helping gains standing, one named at the moot loses it (P7.6).
- The hunt (a `callings.json` dark entry on 6E's frame, beside the zealot): opens on the zealot's bar plus a spell or sign seen within 84 days of a misfortune; names the Gifted seen, else as the zealot; never a child, kin or a friend. Stages watching, testing, naming, leading the hunt.
- Tests are scenes, a step a season: iron (a horseshoe over the door), salt on the step, cold water (a ducking that chills); each a line and a tale.
- Turns: the Gifted heals or warms the hunter's kin; the law set to Welcome; the priest's word; a peacemaker friend (V-264).
- Every agreed naming counts toward the witch-hunt town.
- The false Gifted: greedy or restless and well liked, no gift, not on the quack path; tricks a dowsing rod, a sleight with fire, a fever charm, paid in goods; last stage standing rises, "the wise one". Exposed when a promise fails before the moot or a real Gifted's spell is seen beside a trick; ends exposed (shamed, or charged as a cheat under the Punishment law), never found out (byname "the Wise"), or hunted.
- A Gifted cast out may take spouse and children; a child is never cast out alone.
- A hidden Gifted may still walk the hunt (Eir did); their own gift seen ends it.

## Done when (P7.6)

A Skarn-born colonist's belief about a caster moves after seeing a spell; no accusation names a child; the hunt and the false Gifted each end three ways in content.

## Build

- **Part 1 (V-349):** gift `seen.ts` (`gift.seen`, tale `gift-seen`, `viewsOf`, `fearsOf`, `mayCast`), dark `gifted.ts` (`dark.gifted` at the moot), zealot agreeing by fear; words in gift.json `seen` and `sheet` (`views`, `named`, `grace`, `restSpells`, `ways`); memories `saw-witchcraft`, `saw-gift-good` lean the Strange ways settings. Views are not stored: they are read from the tales of the Gifted's magic each person holds, so they fade as the tales are forgotten. Assumptions (WS-06): faith counts only as the devout trait; a Gifted cast out goes alone until part 2. Tests: gift `seen.test.ts`, dark `shadow.test.ts`, worker `giftview.test.ts`.
- **Part 2, the witch-hunter (V-349):** callings.json `witch-hunter` (stages watching, testing, naming, hunting; turns healed kin, the law at Welcome, a peacemaker, their own gift seen), frame `dark.hunt` (the tests, one a `season`), dark `hunt.ts`; calling tests `giftseen` and `law`; memories `witch-tested`, `ducked`, `kin-healed-by-gift`; tales `hunt-test`, `witch-hunter-seen`. The hunting stage is reached only at the moot. Test: dark `hunt.test.ts`.
- **Part 3, the false Gifted (V-350):** callings.json `false-gifted` (stages tricks, paid, the wise one; ends dry, exposed, shown, hunted, wise), frame `dark.trick`, dark `trick.ts` (`dark.trick`, tale `false-gift` counted by gift.json `seen.claims`), bar tests `gifted` and `casters` (calling `giftbar.ts`).
