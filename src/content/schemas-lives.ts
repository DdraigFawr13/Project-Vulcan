// Everyone's life in short (Phase 8P Slice 6, V-420, docs/SOMEONE_TO_FOLLOW.md). `moments`: which
// ledger lines are a moment of `who`'s life (its `first`, `second` or `third` actor, `all`, the
// `rest` but the first, or the first's `partner`, `parent` or `child`), only `if` a slot starts so, or `named` in a slot, or
// once `grown`; `say` in past tense with the line's slots and {They} {they} {them} {their}, `again` from the second time on; not told
// when the same life has one `under` it within `foldDays` (`event/end` names a dark path's end);
// `data` names slots the line carries beside its template's. The first entry that fits is the one.
// `dark`: each dark path's opening and ends; `quiet` ends say `untold` when the valley never knew.
// `opening`: the first line of a life. `next`: why someone comes next; `grief` and `passed` sort the
// memories it reads.
import { bool, list, map, num, obj, opt, oneOf, ref } from './schema';
import { count, text, texts } from './schema-fields';

const who = oneOf(
  ...(['first', 'second', 'third', 'all', 'rest'] as const),
  ...(['partner', 'parent', 'child'] as const),
);

export const LIVES_SCHEMAS = {
  lives: obj({
    ...{ perSeason: num({ min: 1 }), foldDays: count, keepDays: count, suggest: num({ min: 1 }) },
    moments: list(
      obj({
        ...{ event: text, who, weight: num({ min: 1, max: 10 }), say: text },
        ...{ if: opt(map(texts)), named: opt(text), under: opt(texts), data: opt(texts) },
        ...{
          again: opt(text),
          grown: opt(bool()),
          secret: opt(bool()),
          rel: opt(obj({ m: text, f: text })),
        },
      }),
    ),
    untold: text,
    dark: map(obj({ opened: text, ends: map(text), quiet: texts })),
    opening: obj({ founder: text, came: text, master: text, born: text, left: text }),
    when: text,
    next: map(text),
    grief: list(ref('memories')),
    passed: list(ref('memories')),
  }),
};
