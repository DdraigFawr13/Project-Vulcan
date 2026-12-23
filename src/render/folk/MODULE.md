# render/folk

The parts table people are drawn from.

- **Public API:** `lookOf(person)` (`look.ts`: people, age, hair, skin, dress, hat, from what the worker sends and the person's own number), `heightOf`, `breadthOf`, `headOf`, `feetOf`, `isChild`; the parts in a 60 by 90 box (`BODY`, `DWARF_BODY`, `TOYS`, `HEADS`), `worn(rows, look)` and `dyesOf(look)`. The page's `folkfigure.ts` sews the band's figures from them.
- **State owned:** none; the same person always looks the same.
- **Rules:** no Phaser and no page here, so the page and the tests can read it alone. A picture choice, never a game rule.
- **Tests:** `src/ui/folkfigure.test.ts`.
