// A valley with a purpose (Phase 8P Slice 5, V-418, docs/VALLEY_PURPOSE.md). `promise`: `plates`
// founders each ask for one of `kinds` in the first `days`; `from` weighs who asks (home's record,
// traits, culture `values` at `least` or at `most`, `top` skill, `best` level, a skill they `knows`,
// the land's `custom`), one a founder and one a `group`; `because` words the strongest cause. Making
// it `sets` its laws (once line `waits` comes); it `breaks` when the player sets a law so, or
// `fails`. `broken` and `kept`: standing `by` for `days`. `tally`: what the year's judgement counts,
// its words for none, one and many. `aim`: up to `most` of `kinds` at a season's turn, open `days`,
// one backed resting `rest` days. A kind is offered in `seasons` (any when left out) by what its
// `measure` reads (`good`, below `under` or the `target`; `more` per cent on top; `food` days in
// store), pulls `levers` (but one standing at its `unless`) and lets them go at its end, or at season `keep`; `last` is judged only at
// the season's end.
import { bool, list, map, num, obj, oneOf, opt, ref, str } from './schema';
import { count, id, text, texts } from './schema-fields';

const weights = opt(map(num({ min: 1 })));
const standing = obj({ by: num(), days: num({ min: 1 }), text });

export const PURPOSE_SCHEMAS = {
  purpose: obj({
    promise: obj({
      plates: num({ min: 1 }),
      days: num({ min: 1 }),
      broken: standing,
      kept: standing,
      memories: obj({ broken: ref('memories'), carried: ref('memories') }),
      card: obj({
        ...{ kicker: text, title: text, body: text },
        none: obj({ name: text, cost: text }),
      }),
      because: obj({
        ...{ home: map(str()), value: map(str()), loose: text, trait: text },
        ...{ top: text, best: text, knows: text, custom: text },
      }),
      kinds: list(
        obj({
          ...{ id, name: text, group: text },
          sets: list(obj({ law: text, to: text })),
          waits: opt(text),
          says: text,
          breaks: map(texts),
          fails: opt(oneOf('hungry', 'untaught')),
          if: text,
          tally: obj({ lines: list(str()), nouns: texts }),
          from: obj({
            home: weights,
            traits: opt(map(num({ min: 1 }), 'traits')),
            values: opt(
              list(
                obj({ value: text, least: opt(count), most: opt(count), weight: num({ min: 1 }) }),
              ),
            ),
            top: opt(map(num({ min: 1 }), 'abilities')),
            best: opt(list(obj({ at: count, weight: num({ min: 1 }) }))),
            knows: opt(obj({ skill: ref('abilities'), at: count, weight: num({ min: 1 }) })),
            custom: opt(obj({ law: text, is: text, weight: num({ min: 1 }) })),
          }),
        }),
      ),
    }),
    aim: obj({
      ...{ most: num({ min: 1 }), days: num({ min: 1 }), rest: count, memory: ref('memories') },
      ...{ head: text, body: text },
      kinds: list(
        obj({
          ...{ id, group: text, weight: num({ min: 1 }), name: text, why: text, says: text },
          ...{ back: text, now: text, seasons: opt(texts), keep: opt(text) },
          measure: oneOf(
            ...(['store', 'homes', 'stock', 'ask', 'beds'] as const),
            ...(['tavern', 'pupil', 'iron', 'arms'] as const),
          ),
          ...{
            good: opt(text),
            seam: opt(text),
            under: opt(count),
            target: count,
            more: opt(count),
          },
          ...{ food: opt(count), last: opt(bool()) },
          levers: list(
            obj({
              lever: oneOf('stock', 'build', 'law', 'ask'),
              id: text,
              to: text,
              unless: opt(texts),
            }),
          ),
          art: text,
        }),
      ),
    }),
  }),
};
