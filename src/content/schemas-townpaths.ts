// Shape of the town paths file (src/content/data/townpaths.json, 6E Slice 6, V-321). What each
// dial does: engine/core/townpaths.ts.
import { bool, list, map, num, obj, oneOf, opt, ref, str } from './schema';
import { count, id, text } from './schema-fields';

export const TOWNPATHS_SCHEMAS = {
  townpaths: obj({
    keep: num({ min: 1 }),
    takes: list(str()),
    gone: list(str()),
    dead: list(str()),
    shares: map(text),
    page: obj({
      head: text,
      since: text,
      child: text,
      endsIf: text,
      before: text,
      was: text,
      none: text,
      now: text,
    }),
    paths: list(
      obj({
        id,
        test: oneOf(
          'hard',
          'lawless',
          'tight',
          'feud',
          'emptying',
          'cult',
          'pilgrim',
          'witch',
          'free',
        ),
        epithet: text,
        word: text,
        why: text,
        lean: text,
        ends: map(text),
        endsIf: text,
        behind: oneOf('law', 'trouble', 'houses', 'gone', 'cult', 'actors'),
        law: opt(str()),
        from: opt(str()),
        at: opt(str()),
        to: opt(str()),
        n: opt(count),
        share: opt(num({ min: 1, max: 100 })),
        trouble: opt(str()),
        path: opt(str()),
        hush: opt(bool()),
        stops: opt(list(oneOf('kin'))),
        mark: opt(ref('memories')),
        child: opt(ref('memories')),
        favour: opt(str()),
        whys: opt(map(text)),
        shun: opt(count),
        seeks: opt(list(str())),
        draw: opt(num({ min: 0, max: 100 })),
      }),
    ),
  }),
};
