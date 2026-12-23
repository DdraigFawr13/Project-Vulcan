# Map people (Phase 8U Slice 8 detail)

What the people on the map become, for the two builds of `docs/phases/PHASE_8U.md` Slice 8. Decided by V-413. Pictures: https://claude.ai/artifact/UrxDtnQeTEhXsBXNjs5Hp7. Round `questions-8u-s8-1` on the form inbox: every recommendation taken 2026-12-23, open for changes; read it before building. Source to build from: project files `vulcan/8u-s8-mockup/src/` (`mapfolk.ts` draws, `mapheads.ts` holds the side and back heads and closed eyes, `lib.js` the poses and the dress rule).

## Decided

- **Drawn by code** from the band's parts table, so a person on the map has the skin, hair, hat and dress of their face. Nothing is bought.
- **Tools** show only at work or on the way to it, as today.
- **Coats** hang open so the dress shows, in the cloak, leather and hide of V-190; ragged ones dull, fine ones edged in gold.
- **One spot, many people:** drawn side by side. The picture alone moves; the engine, a tap's tile and the finder's `placeOf` keep the real tile, and `personAt` finds whoever is drawn under the finger.
- **Heights** are the band's (`heightOf`): dwarves, halflings and goblins come out smaller than today. Children start small and grow every year.
- **Hurt:** blood on the part until it is bound, then a bandage. The dead are grey. Sleepers shut their eyes and take their hats off.

## The dress rule

No two people share dress, hair and hat. Take everyone who ever came, in the order they came (then by id). Someone whose dress colour, hair style and natural hair colour all match someone before them takes the next of the ten dress colours that is free. Only things that never change with age are compared, so nobody's dress changes later. When all ten are taken, theirs stays.

The worker settles it, because the page's list drops the gone and would settle it differently, and sends the dress in `look`; the band, faces and map all read that. It is worked out, never saved, and uses no random stream, so no save or ledger line changes. Tried on four real villages: no pair left alike among 5, 5, 11 and 41 living; 1, 0, 0 and 9 of them change dress. Two elders whose hair has both gone grey can still match; none did. Test: the 41 (project files `vulcan/8u-s4/`, or a made crowd) have no pair, and the same person keeps their dress as others come, age and die.

## The figure

- One art pixel is one map pixel, hard edged, one dark outline. A grown human is 40 px tall, 1¼ tiles, feet near the tile's foot, on a 72 by 76 canvas with the ground at 36, 70. Under it a soft shadow.
- **Facings:** front is the band's own table; side and back heads are in `mapheads.ts`; west mirrors east.
- **Walking:** four steps, chosen by the trail's distance as today's are.
- **Working:** today's `poseAt` and beats (V-194) stay. The arm follows the tool: about 70° forward less 0.55 of the tool's angle, at most 150°, drawn over the head once raised. Gathering kneels; stirring and bench work move the arm. Chips, sparks and clods stay as they are.
- **Carrying:** a load is held in both arms at the belly, behind the body when they walk away.
- **Eyes** open are never one pixel row tall, or a small child looks asleep.
- **Lying:** the hurt and dead head east, sleepers head west, as `asleep.ts` does now. In a bed only the head shows, inside the bed's width, with the quilt drawn over the shoulders. `asleep.ts` assumes a 32 px frame, so its numbers change with the figure.
- **Side by side:** a square-ish grid, 23 px across and 17 px down, odd rows 9 px over, nearest row drawn last. The "!" goes over the one who needs you.

## What the build needs to know

- **Layers.** `render` may not import `ui` (`npm run boundaries`), and the parts table lives in `src/ui/folk*.ts`. Move the table (`folklook`, `folkparts`, `folkbody`, `folkheads`) under `src/render/`, which `ui` may import, in its own commit first.
- **Bound or not.** A walker's `health.parts` says `bleeding` or `healing`. `healing` also covers a wound nobody has bound, so the worker must add which it is.
- **Speed.** A drawing took 5 to 9 ms in headless Chromium, unoptimised. Draw on demand, keep it, and spread a crowd's first drawings over frames. Kept pictures are per person, facing, step, coat and wound, so drop them when any of those change or the person is gone. Frame time as in Slice 1: within 10% of main's at 18 people. Never tried on a real phone.
- **Old sheet.** Once nothing reads `sprites-people` (the reeve, strangers and thumbnails included), it goes: 1,461 frames, 223 KB of picture and 554 KB of frame list.
- **Stays:** trails, specks, the "!", finder rings, thought bubbles, overview dots.

## Two builds

1. **Standing and walking:** the table's move, the worker's dress rule, facings, steps, coats, children, side by side, and the reeve. Until part 2, someone working stands in the new figure and holds the tool or load at its hand.
2. **Work and the rest:** arms, kneeling, loads in arms, wounds, the dead and sleepers; then the old sheet goes.

## Known weak spots

- Zoomed right out, people are a few dots of colour, and brown and orange dresses fade on bare earth. The "!" still shows.
- In red- and green-blind views some dresses come close; hair, hats and outline tell those people apart.
- Measured in 14 days of three valleys, 5%, 5% and 11 to 15% of waking person-hours are spent sharing a tile; at one moot 8 of 11 stood on one.
- PixelLab, if ever wanted: the plan has expired with 0 drawings left. A new one is $10 to $12 a month by one review; not confirmed on their site.
