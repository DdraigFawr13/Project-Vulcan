// Shape of the growing town's file (src/content/data/town.json, 6D, V-244, V-245): the stages a
// town reaches and what each needs, the Town ways law the street stage sets, and the street,
// lane and High Street dials. What each does: engine/core/town.ts.
import { list, map, num, obj, oneOf, opt, ref } from './schema';
import { count, id, text } from './schema-fields';

export const STAGES_SCHEMAS = {
  town: obj({
    stages: list(
      obj({
        id,
        name: text,
        about: text,
        needs: list(
          obj({
            kind: oneOf('homes', 'living', 'well', 'shrineOrTavern', 'road', 'right'),
            n: opt(num({ min: 1 })),
            met: text,
            wait: text,
            lost: opt(text),
          }),
        ),
      }),
    ),
    feast: obj({ kept: text, none: text }),
    law: obj({ id, from: id, setting: id }),
    street: obj({
      door: num({ min: 1 }),
      beside: num({ min: 1 }),
      weigh: count,
      most: count,
      green: count,
    }),
    lane: obj({ name: text, start: num({ min: 1, max: 4 }), most: num({ min: 1 }) }),
    high: obj({ stage: id, width: num({ min: 2, max: 3 }) }),
    hall: obj({
      name: text,
      board: text,
      holds: text,
      page: text,
      start: num({ min: 1, max: 4 }),
      size: id,
      stage: id,
      outside: num({ min: 1 }),
      running: num({ min: 1 }),
      edge: list(num({ min: 2 })),
    }),
    quarter: obj({ near: num({ min: 1 }), weigh: count }),
    butcher: obj({
      item: ref('items'),
      near: num({ min: 1 }),
      minutes: num({ min: 1 }),
      drag: num({ min: 1, max: 100 }),
    }),
    // Growing pains (6D Slice 5): what each strain counts and the work it brings (core/town.ts).
    strains: obj({
      list: list(
        obj({
          id: oneOf('walk', 'queue', 'dark', 'slops', 'ford', 'bridge', 'thatch', 'pits', 'strays'),
          name: text,
          days: num({ min: 1 }),
          line: num({ min: 1 }),
          want: id,
          row: id,
          felt: text,
          ...{ note: text, count: text, mark: text },
        }),
      ),
      well: obj({
        draw: num({ min: 1 }),
        most: num({ min: 1 }),
        apart: num({ min: 1 }),
        near: num({ min: 1 }),
      }),
      dark: obj({
        per: num({ min: 1 }),
        light: num({ min: 1 }),
        near: num({ min: 1 }),
        most: num({ min: 1 }),
        parts: list(text),
        what: text,
        where: text,
      }),
      slops: obj({ near: num({ min: 1 }) }),
      ford: obj({ most: num({ min: 1 }), what: text, bridge: text, stone: text }),
      drain: obj({ below: num({ min: 1 }), reach: num({ min: 1 }), near: num({ min: 1 }) }),
      strays: obj({
        chance: num({ min: 1, max: 100 }),
        eats: num({ min: 1 }),
        penned: num({ min: 1 }),
        near: num({ min: 1 }),
      }),
      works: list(obj({ id, done: text })),
    }),
    // Slice 6 (V-257): the carts that swap on the green; what each does: engine/market/MODULE.md.
    market: obj({
      page: text,
      right: obj({ stage: id }),
      build: obj({ name: text, start: num({ min: 1, max: 4 }) }),
      works: obj({
        square: obj({ r: num({ min: 1 }), why: text }),
        stalls: obj({ n: num({ min: 1 }), why: text }),
        cross: obj({ why: text }),
        yard: obj({ carts: num({ min: 1 }), tiles: num({ min: 1 }), why: text }),
        strain: text,
      }),
      day: obj({
        on: num({ min: 1, max: 28 }),
        carts: num({ min: 1 }),
        reach: num({ min: 1 }),
        stay: num({ min: 0, max: 100 }),
      }),
      fence: obj({ paths: list(text) }),
      pedlar: obj({
        come: list(obj({ month: text, day: num({ min: 1 }), after: text })),
        hour: num({ min: 0, max: 23 }),
        waits: num({ min: 1 }),
        reach: num({ min: 1 }),
        year: num({ min: 1 }),
        bring: num({ min: 1 }),
        load: num({ min: 1 }),
        tool: obj({ item: ref('items'), count: num({ min: 1 }) }),
        road: text,
        from: text,
        short: text,
        none: text,
        little: text,
      }),
      values: map(num({ min: 1 })),
      // Goods with no stock level a cart takes every one of from the store (6U Slice 2 carvings).
      loose: list(ref('items')),
      wares: list(obj({ kinds: list(text), words: text, items: list(ref('items')) })),
    }),
    yard: obj({
      walk: num({ min: 1 }),
      loads: num({ min: 1 }),
      near: num({ min: 1 }),
      reach: num({ min: 1 }),
      heap: num({ min: 1 }),
      firings: num({ min: 1 }),
      kinds: list(obj({ id: oneOf('clay', 'lime'), name: text, what: text, item: ref('items') })),
    }),
    // Names (6D Slice 7, V-259): see core/town.ts.
    names: obj({
      stage: id,
      tales: list(obj({ tale: id, has: opt(text), name: text, why: text })),
      founder: obj({ ends: list(text), why: text }),
      wedding: obj({ names: list(text), why: text }),
      land: obj({
        range: obj({ ends: list(text), why: text }),
        trade: obj({ least: num({ min: 1 }), names: map(list(text)), why: text }),
      }),
      pull: obj({ saw: count, heard: count, self: count, kin: count, friend: count }),
    }),
    streets: obj({
      least: num({ min: 1 }),
      near: num({ min: 1 }),
      high: text,
      by: list(obj({ kind: id, name: text, what: text })),
      household: text,
      back: text,
      home: text,
    }),
    // Ruins and the fall (6D Slice 7 part B, V-259): see core/town.ts.
    ruin: obj({
      ...{ days: num({ min: 1 }), near: num({ min: 1 }), fall: num({ min: 1 }) },
      ...{ quiet: num({ min: 1 }), least: num({ min: 1 }) },
      ...{ fell: ref('memories'), beside: ref('memories'), mend: text, movedOut: text },
      ...{ died: text, left: text, someone: text },
    }),
  }),
};
