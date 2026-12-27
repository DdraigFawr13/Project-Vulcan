// Telling (P6.3, V-155, V-162): each hour, two awake people together may pass a tale: eating
// together or at leisure within `life.relax.reach` tiles, side by side at work (2 tiles), or by a
// lit fire on a winter evening (within `see` tiles), at tales.json `pass` per cent. The teller tells the newest story
// the other has not heard (someone under `perDay` new tales today). A telling can bend it one
// level: `bend.chance` per cent plus the teller's traits, and `softer` per cent of bends tone it
// down. Each telling is a `tale.told` line citing the teller's own line for it, so "why?" walks
// back from any version to the event; the listener holds that version and may believe it.
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import {
  addEntity,
  awake,
  darkActs,
  ofPerson,
  pathOf,
  people,
  pushers,
  tableOf,
} from '../entity/index.ts';
import { cupsTonight, inTavern, keeperOf } from '../inn/index.ts';
import { byAFire, winterEvening } from '../people/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { feedBelief } from './belief.ts';
import { feltAgain } from './bynames.ts';
import { apart, noteFirst, storiesOf, taleDef, taleText } from './tables.ts';
import { sungStories } from './songs.ts';

const WORK_REACH = 2;

/** What outlasts the telling: a story one of these rows tells is kept. */
const KEEPS = ['song', 'byname', 'stone', 'board'];

type Place = 'meal' | 'leisure' | 'work' | 'hearth' | 'tavern';

/** Where `a` and `b` are together this hour, if they are. */
function placeOf(ctx: SystemContext, a: EntityRow, b: EntityRow): Place | undefined {
  const { world, content } = ctx;
  const reach = content.life.relax.reach;
  const d = apart(a, b);
  const both = (...doing: string[]) =>
    doing.includes(a['doing'] as string) && doing.includes(b['doing'] as string);
  if (both('eat', 'feast') && d <= reach) return 'meal';
  if (both('work') && d <= WORK_REACH) return 'work';
  if (!both('relax')) return undefined;
  // At the tavern (6B Bundle 5): both inside it.
  if (inTavern(world, a) && inTavern(world, b)) return 'tavern';
  // Round one fire: both warmed by a fire and within sight of each other.
  const fire =
    winterEvening(world, content) && byAFire(world, content, a) && byAFire(world, content, b);
  if (fire && d <= content.life.sight) return 'hearth';
  return d <= reach ? 'leisure' : undefined;
}

/** The newest story `teller` holds that `listener` has not heard, if `listener` can hear more. */
function toTell(ctx: SystemContext, teller: EntityRow, listener: EntityRow, day: number) {
  const heard = ofPerson(ctx.world, 'tale', listener.id);
  const today = heard.filter((t) => t['teller'] !== 0 && t['heard'] === day);
  // The innkeeper hears more (6B Bundle 5).
  const most =
    listener.id === keeperOf(ctx.world)
      ? ctx.content.tavern.keeper.hears
      : ctx.content.tales.pass.perDay;
  if (today.length >= most) return undefined;
  const known = new Set(heard.map((t) => t['story'] as number));
  return ofPerson(ctx.world, 'tale', teller.id)
    .filter((t) => !known.has(t['story'] as number))
    .sort((a, b) => (b['story'] as number) - (a['story'] as number))[0];
}

/** The level a telling leaves: the same, or one up or down. */
function bent(
  ctx: SystemContext,
  teller: EntityRow,
  story: EntityRow,
  [level, most]: [number, number],
): number {
  const { bend } = ctx.content.tales;
  // A slanderer (6E) makes worse a tale about the one they hold a grudge against.
  const spite =
    pathOf(ctx.world, teller.id)?.['about'] === story['about']
      ? (darkActs(ctx.world, ctx.content, teller.id).bend ?? 0)
      : 0;
  const traits = ofPerson(ctx.world, 'trait', teller.id);
  // After a cup at the tavern (6B Bundle 5) a tale bends more often.
  const cup = cupsTonight(ctx.world, teller.id) ? ctx.content.tavern.bend : 0;
  const chance = traits.reduce(
    (c, t) => c + (bend.traits[t['trait'] as string] ?? 0),
    bend.chance + cup + spite,
  );
  const rng = ctx.rng();
  if (rng.int(100) >= chance) return level;
  const to = !spite && rng.int(100) < bend.softer ? level - 1 : level + 1;
  return Math.max(0, Math.min(most, to));
}

function tell(
  ctx: SystemContext,
  [teller, listener]: [EntityRow, EntityRow],
  mine: EntityRow,
  place: Place,
  day: number,
) {
  const { world, content } = ctx;
  const story = storiesOf(world).find((s) => s.id === mine['story']);
  const def = story && taleDef(content, story['tale'] as string);
  if (!story || !def) return;
  const was = mine['level'] as number;
  const level = bent(ctx, teller, story, [was, def.levels.length - 1]);
  const tale = taleText(content, story, level);
  // A tale that ended in a death has one version, so it neither grows nor shrinks (fate.ts).
  const same = tale === taleText(content, story, was);
  const line = ctx.emit('tale.told', {
    causes: [mine['line'] as number],
    actors: [teller.id, listener.id],
    data: {
      teller: teller['name'] as string,
      listener: listener['name'] as string,
      where: content.tales.places[place],
      tale,
      bent: same ? '' : ` It ${level > was ? 'grew' : 'shrank'} in the telling.`,
    },
  });
  mine['day'] = day;
  addEntity(world, 'tale', {
    person: listener.id,
    story: story.id,
    level,
    teller: teller.id,
    line,
    heard: day,
    day,
  });
  noteFirst(story, level, line);
  feedBelief(ctx, listener.id, def, level, false, line, teller.id);
  story['told'] = (story['told'] as number) + 1;
  feltAgain(ctx, listener.id, story.id, line);
}

/** This hour's tellings, pair by pair in id order. */
export function tellings(ctx: SystemContext): void {
  const { world } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  const up = awake(world);
  if (!(world.entities['tale'] ?? []).length) return;
  for (let i = 0; i < up.length; i += 1)
    for (let j = i + 1; j < up.length; j += 1) {
      const [a, b] = [up[i]!, up[j]!];
      const place = placeOf(ctx, a, b);
      if (!place || ctx.rng().int(100) >= ctx.content.tales.pass[place]) continue;
      const ab = toTell(ctx, a, b, day);
      const ba = toTell(ctx, b, a, day);
      if (ab && (!ba || ctx.rng().int(2) === 0)) tell(ctx, [a, b], ab, place, day);
      else if (ba) tell(ctx, [b, a], ba, place, day);
    }
}

/** A tale heard but neither told nor heard again for `forgetDays` is forgotten (one seen or in a
 * song still sung stays),
 * the tales of the dead go with them (6A review P6), and a story nobody holds goes, unless a song,
 * a byname, a stone or a board on the hall wall still tells it (P8 Slice 11). */
export function forget(ctx: SystemContext): void {
  const { world, content } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  const tales = world.entities['tale'] ?? [];
  const dead = new Set(
    people(world)
      .filter((p) => p['status'] === 'dead' || p['status'] === 'buried')
      .map((p) => p.id),
  );
  // A tale in a song still sung is never forgotten (6B Bundle 5); one told by a calling holder
  // whose push has `keep` is kept that per cent as long (the lorekeeper, 6B Bundle 6).
  const sung = sungStories(ctx);
  const keep = new Map(pushers(world, content).map((h) => [h.person.id, h.push.keep ?? 100]));
  const keptFor = (t: EntityRow) =>
    Math.floor((content.tales.forgetDays * (keep.get(t['teller'] as number) ?? 100)) / 100);
  world.entities['tale'] = tales.filter(
    (t) =>
      !dead.has(t['person'] as number) &&
      (t['teller'] === 0 ||
        sung.has(t['story'] as number) ||
        day - (t['day'] as number) < keptFor(t)),
  );
  const held = new Set(
    ['tale', ...KEEPS].flatMap((k) =>
      // A song still being made (`made` 0) tells nothing yet.
      tableOf(world, k).flatMap((t) => (t['made'] === 0 ? [] : [t['story'] as number])),
    ),
  );
  world.entities['story'] = storiesOf(world).filter((s) => held.has(s.id));
  world.entities['song'] = tableOf(world, 'song').filter((s) => held.has(s['story'] as number));
}
