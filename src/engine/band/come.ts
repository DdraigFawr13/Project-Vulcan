// Someone sets out for the valley (P5.9): one or a couple drawn as the band was, dressed for the
// road and walking in from their home's side to the green, where the band speaks (verdict.ts).
// Every road to the green ends here: the daily dice (notice.ts), the road with no neighbours, a
// market day, a lean's trade, kin (strangers.ts), and a village refused in need (engine asks).
import {
  clockAt,
  COURTING_AGE,
  type EngineContent,
  type EntityRow,
  type RngStream,
  TICKS_PER_DAY,
  type WorldState,
} from '../core/index.ts';
import { people, entityOf } from '../entity/index.ts';
import { putOn } from '../goods/index.ts';
import { expose, illDef } from '../health/index.ts';
import type { Neighbour, Reason } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { bringKnown, drawGroup, knownOf } from './band.ts';
import { edgeSpot, roadHeld, toGreen } from './edge.ts';
import { drawnBy } from './odds.ts';
import { comeOnPath } from './onpath.ts';
import { addPerson, NOTHING } from './row.ts';
import { drawSmithing } from './smithing.ts';

export const strangersOf = (world: WorldState): EntityRow[] =>
  people(world).filter((p) => p['status'] === 'stranger');

/** Whether a stranger is on their way in or waiting: one group at a time. */
export const strangerAbout = (world: WorldState): boolean =>
  strangersOf(world).some((p) => (p['waits'] as number) >= 0);

/** Whether someone may set out: nobody about, and `notice.gap` days since the last came. */
export function roadClear(world: WorldState, content: EngineContent): boolean {
  const came = world.systems['strangers']?.['came'];
  const gap = content.strangers.notice.gap * TICKS_PER_DAY;
  return !strangerAbout(world) && (!came || world.tick - came >= gap);
}

/** Why someone comes, and what is particular to their road. */
export interface Coming {
  reason: Reason;
  /** The line that drew them (a market day, a lean known, a turning point, a refusal); the
   * store, beds and name say so in a line of their own when there is none. */
  by?: number;
  /** The skill a lean's tradesman brings. */
  skill?: string;
  /** Refused in need: they bring nothing, and none is too young to be wed. */
  nothing?: boolean;
}

/** Someone comes from `n`, walking in to the green; true once they have set out. */
export function come(ctx: SystemContext, rng: RngStream, n: Neighbour, c: Coming): boolean {
  const { world, content } = ctx;
  const s = content.strangers;
  const { reason } = c;
  const spot = edgeSpot(world, content, n.dir);
  if (!spot || roadHeld(world, n.dir)) return false;
  const settled = (world.entities['colony'] ?? [])[0]?.['settled'] as number | undefined;
  const from = [settled || world.begunEvent];
  const record =
    reason.line && ctx.emit('region.record', { causes: from, data: { text: `“${reason.line}”` } });
  const drawn = c.by || drawnBy(ctx, from);
  const home = { name: n.name, culture: n.culture, days: n.days, dir: n.dir };
  const taken = people(world).map((p) => p['name'] as string);
  const group = drawGroup(rng, content, home, taken, c.nothing ? COURTING_AGE : 0);
  const known = c.skill
    ? { skill: c.skill, key: reason.kind }
    : knownOf(content, n.kind, n.culture);
  if (known) for (const p of group) bringKnown(rng, content, p, known.skill);
  const animal = rng.int(100) < s.animal ? rng.pick(s.animals) : '';
  const brings = c.nothing ? NOTHING : animal;
  const smith = drawSmithing(rng, content, group);
  const year = clockAt(world.tick, content.calendar).year;
  const ids = group.map((p, k) =>
    addPerson(
      world,
      content,
      p,
      { ...spot, status: 'stranger', arrived: drawn, born: year - p.age, rest: 0 },
      smith[k]!,
      {
        ...{ reason: reason.kind, sent: record || drawn, brings: k === 0 ? brings : '' },
        ...{ known: known?.skill ?? '', knownWhy: known?.key ?? '' },
      },
    ),
  );
  const rows = ids.map((id) => entityOf(world, 'person', id)!);
  // They come dressed for the road (P5.5).
  for (const p of rows)
    for (const kind of content.clothes.newcomer) putOn(world, content, p, kind, drawn);
  if (rows.length > 1) [rows[0]!['partner'], rows[1]!['partner']] = [ids[1]!, ids[0]!];
  if (!c.by) comeOnPath(ctx, rows[0]!, reason.kind, drawn, n.name);
  for (const p of rows) toGreen(ctx, p);
  // A neighbour struck lately (P5.7): each of its people may carry the disease, showing later.
  const def = n.sick && illDef(content, n.sick.ill);
  if (def)
    for (const p of rows)
      expose(ctx, p, def.id, `came from ${n.name}, where ${def.name} was lately`, [drawn]);
  (world.systems['strangers'] ??= {})['came'] = world.tick;
  return true;
}
