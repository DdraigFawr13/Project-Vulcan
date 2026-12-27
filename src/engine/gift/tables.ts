// The gift's table (P7 Slice 1, V-320): one row per person, made the hour they first count as one
// of the valley (born, founding or admitted). The person row is band's; the gift is kept apart.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { byCircle, relicGift, type Schemas, ofPerson } from '../entity/index.ts';

export const GIFT_TABLES: Schemas = {
  /** A person's gift: `tier` (tiers.json id, `none` for most), `school` ('' for none), `power`;
   * `why` `parent`, `spot`, `both` or '' (what raised the odds), the line that told it (`line`,
   * 0 for a gift nobody saw roll), `knacks` counted, `said` the season key of the last knack line
   * (0 for none yet), `hand` minutes of doubled work left at `handJob` (`shown` 1 once said),
   * `piece` 1 while the next
   * made piece is a step finer; `study` days read at the schoolroom, `studyDay` the last such day,
   * `book` the book last read. */
  gift: {
    ...{ person: 'entity', tier: 'text', school: 'text', power: 'int', why: 'text' },
    ...{ line: 'event', knacks: 'count', said: 'int', hand: 'count', handJob: 'text' },
    ...{ shown: 'int', piece: 'int', study: 'count', studyDay: 'int', book: 'int' },
    // Slice 2 (V-330): `taught` the line of the first spell (0 untaught), `spells` learnt ('|'),
    // `lesson` hours toward the next, `by` the teacher of the last hour of lessons, `last` the
    // line of the last spell learnt; `signs` shown, `signLine` the last one someone saw; `burst`
    // the outburst's line (0 none, once a life).
    ...{ taught: 'event', spells: 'text', lesson: 'count', by: 'entity', last: 'event' },
    ...{ signs: 'count', signLine: 'event', burst: 'event' },
    // Part 2: `read` days read in their school's book toward the next spell, `readDay` the last.
    ...{ read: 'count', readDay: 'int' },
    // Slice 3 (V-332): `casts` in all, `castDay` the day `uses` (`spell=n|…`, today's) counts,
    // `cast` the spells ever cast ('|'), `castLine` the last cast's line; `over` overcasts, the
    // last's line `overLine`, `troubles` the keys of the last few troubles overcast for.
    ...{ casts: 'count', castDay: 'int', uses: 'text', cast: 'text', castLine: 'event' },
    ...{ over: 'count', overLine: 'event', troubles: 'text' },
    // Part 2, the burnt-out: `dimmed` power taken while dimmed, `spentLine` the gift's going.
    ...{ dimmed: 'count', spentLine: 'event' },
    // Slice 4 (V-334): `seers` who saw a spell, each with the season (`who=season|…`, one tale a
    // season each); `outsideLine` the last spell seen outside the household under Watch.
    ...{ seers: 'text', outsideLine: 'event' },
    // P8 Slice 8 (V-443): `fought` the last fight they were seen using magic in, `foughtAt` its
    // tick; `split` the line of the valley splitting over it (0 none, once a life).
    ...{ fought: 'event', foughtAt: 'int', split: 'event' },
  },
  /** A taught Gifted teaching one pupil of their school (Slice 2 q3), under the Apprentices law;
   * `ended` the tick it ended (0 while it holds). */
  giftbond: {
    ...{ teacher: 'entity', pupil: 'entity', school: 'text', line: 'event', since: 'int' },
    ended: 'int',
  },
};

/** The fields a new gift row starts with besides who, tier, school, power, why and line. */
export const FRESH = {
  ...{ knacks: 0, said: 0, hand: 0, handJob: '', shown: 0, piece: 0, study: 0, studyDay: 0 },
  ...{ book: 0, taught: 0, spells: '', lesson: 0, by: 0, last: 0, signs: 0, signLine: 0 },
  ...{ burst: 0, read: 0, readDay: 0, casts: 0, castDay: -1, uses: '', cast: '', castLine: 0 },
  ...{ over: 0, overLine: 0, troubles: '', dimmed: 0, spentLine: 0, seers: '', outsideLine: 0 },
  ...{ fought: 0, foughtAt: 0, split: 0 },
};

/** The gift row of person `id`, if the gift system has rolled one. */
export function giftOf(world: WorldState, id: number): EntityRow | undefined {
  return ofPerson(world, 'gift', id)[0];
}

/** A tier's place in tiers.json, -1 for none such. */
export const rankOf = (content: EngineContent, tier: string): number =>
  content.tiers.findIndex((t) => t.id === tier);

/** Whether a tier is `raised` or stronger ("Gifted or stronger"). */
export const isGifted = (content: EngineContent, tier: string): boolean =>
  rankOf(content, tier) >= rankOf(content, content.gift.raised);

/** The spells a gift of `school` at `power` can reach, weakest first (abilities.json, without the
 * great spells learn `never` teaches). */
export function spellsWithin(content: EngineContent, school: string, power: number) {
  return content.abilities
    .filter(
      (a) =>
        a.school === school &&
        (a.requirements?.['power'] ?? 0) <= power &&
        !content.gift.learn.never.includes(a.id),
    )
    .sort((a, b) => (a.requirements?.['power'] ?? 0) - (b.requirements?.['power'] ?? 0));
}

/** The spells a gift row knows. */
export const spellsOf = (g: EntityRow): string[] =>
  String(g['spells'] ?? '')
    .split('|')
    .filter((x) => x);

/** How much stronger `p` counts: works.json `circle.power` by a finished stone circle, or an
 * artifact's power they hold (a ring), whichever is the greater, never both (V-354 q2, q3). */
export function liftOf(ctx: { world: WorldState; content: EngineContent }, p: EntityRow): number {
  const circle = byCircle(ctx.world, ctx.content, p) ? ctx.content.works.circle.power : 0;
  return Math.max(circle, relicGift(ctx.world, ctx.content, p.id, 'power'));
}

/** The next spell gift row `g` could learn, if Gifted and any is left within its power. */
export function nextSpell(content: EngineContent, g: EntityRow) {
  if (!isGifted(content, g['tier'] as string)) return undefined;
  const known = spellsOf(g);
  return spellsWithin(content, g['school'] as string, g['power'] as number).find(
    (a) => !known.includes(a.id),
  );
}

/** The gift row of person `id`, by the system's context. */
export const rowOf = (ctx: { world: WorldState }, id: unknown): EntityRow | undefined =>
  ofPerson(ctx.world, 'gift', id)[0];

/** Whether teacher row `tg` knows the next spell pupil row `g` has to learn. */
export function canTeach(
  ctx: { content: EngineContent },
  tg: EntityRow | undefined,
  g: EntityRow | undefined,
): boolean {
  const next = g && nextSpell(ctx.content, g);
  return !!tg && !!next && spellsOf(tg).includes(next.id);
}
