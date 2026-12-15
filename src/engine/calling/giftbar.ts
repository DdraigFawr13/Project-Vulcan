// The gift's tests of a dark path's bar (P7 Slice 4, V-334): a tale of a Gifted's magic held, the
// Strange ways law's setting, and (part 3, the false Gifted) a gift of one's own and Gifted who
// cast in the valley. Gift rows are read as rows; calling does not import the gift engine.
import type { CallingTest, EntityRow } from '../core/index.ts';
import { TICKS_PER_DAY } from '../core/index.ts';
import { personName, personOf, tableOf as rows } from '../entity/index.ts';
import { lawRow, settingOf } from '../law/index.ts';
import type { Measure, Seen } from './bar.ts';

/** `p` holds a tale of a living Gifted's spell or sign (gift.json `sheet.tales`) heard in `from`
 * days, naming them; `kin`, one about `p` held by another (their own gift seen). */
export function giftSeenTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const tales = new Set(s.content.gift.sheet.tales);
  const day = Math.floor(s.world.tick / TICKS_PER_DAY);
  const stories = new Map(
    rows(s.world, 'story')
      .filter((x) => tales.has(x['tale'] as string) && (x['about'] === p.id) === !!t.kin)
      .map((x) => [x.id, x]),
  );
  const held = rows(s.world, 'tale')
    .filter((r) => stories.has(r['story'] as number) && (r['person'] === p.id) !== !!t.kin)
    .filter((r) => day - (r['heard'] as number) <= (t.from ?? 0))
    .map((r) => stories.get(r['story'] as number)!)
    .filter((x) => t.kin || personOf(s.world, x['about'])?.['status'] === 'alive')
    .sort((a, b) => (b['event'] as number) - (a['event'] as number));
  const top = held[0];
  const who = top ? personName(s.world, top['about'] as number) : '';
  return {
    pass: !!top,
    score: held.length,
    word: t.word.replace('{n}', who),
    skill: '',
    cite: (top?.['event'] as number) ?? 0,
  };
}

/** Law `id` stands at setting `event`. */
export function lawTest(s: Seen, t: CallingTest): Measure {
  const pass = settingOf(s.world, s.content, t.id ?? '').id === t.event;
  const cite = pass ? ((lawRow(s.world, t.id ?? '')?.['line'] as number) ?? 0) : 0;
  return { pass, score: pass ? 1 : 0, word: t.word, skill: '', cite };
}

/** `p` was born with a gift (any tier but `none`), hidden or known; with `id`, of one of its
 * schools ("life|mind", P7 Slice 8). */
export function giftedTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const g = rows(s.world, 'gift').find((x) => x['person'] === p.id);
  const school = !t.id || t.id.split('|').includes(g?.['school'] as string);
  const pass = !!g && !['', 'none'].includes(g['tier'] as string) && school;
  return { pass, score: pass ? 1 : 0, word: t.word, skill: '', cite: 0 };
}

/** At least `from` (1 if unset) living others have cast a spell (a taught Gifted at work). */
export function castersTest(s: Seen, p: EntityRow, t: CallingTest): Measure {
  const casters = rows(s.world, 'gift')
    .filter((g) => g['person'] !== p.id && (g['castLine'] as number) > 0)
    .filter((g) => personOf(s.world, g['person'])?.['status'] === 'alive');
  const pass = casters.length >= (t.from ?? 1);
  const cite = pass ? (casters[0]!['castLine'] as number) : 0;
  const who = casters[0] ? personName(s.world, casters[0]['person'] as number) : '';
  return { pass, score: casters.length, word: t.word.replace('{n}', who), skill: '', cite };
}
