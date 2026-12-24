# render/folk

The parts table people are drawn from.

- **Public API:** `lookOf(person)` (`look.ts`: people, age, hair, skin, dress, hat, from what the worker sends and the person's own number), `heightOf`, `breadthOf`, `headOf`, `feetOf`, `isChild`; the parts in a 60 by 90 box (`BODY`, `DWARF_BODY`, `TOYS`, `HEADS`), `worn(rows, look)` and `dyesOf(look)`. The page's `folkfigure.ts` sews the band's figures from them. `stand(look, stance)` draws one on the map: plain RGBA pixels, one art pixel a map pixel, cut from a 72 by 76 `SHEET` with the ground at 36, 70.
- **Drawing for the map (V-415, V-416):** `stand.ts` lays legs and arms (`limbs.ts`: stepping, at work, round a load, kneeling, with their blood or bandages), dress (`mapdress.ts`), an open coat (`coat.ts`) and a head from the front (`heads.ts`), side (`sideheads.ts`) or back (`backheads.ts`, and shut eyes), founders' marks (`facemarks.ts`); west mirrors east. `cover.ts` says which pixels a path covers, in plain sums; `picture.ts` shades each part, puts one dark line round the whole and a soft shadow under it.
- **State owned:** paths cut to lines, kept by path; the same person always looks the same.
- **Rules:** no Phaser and no page here, so the page and the tests can read it alone. A picture choice, never a game rule.
- **Tests:** `stand.test.ts`, `src/ui/folkfigure.test.ts`.
