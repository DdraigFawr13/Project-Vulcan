// Found out and coming home (6E Slice 3, V-261 q6 A). The camp is secret until someone comes
// within sight of it (the smoke seen from farther while its fire burns): a line the tales copy.
// A pardon is heard at the first moot after the law that cast them out is set to let them be: the
// Punishment law to None for a theft or a brawl, the Strange ways law to Welcome for a spell, a
// cult or a raising (V-437). A law that stood so when they were cast out pardons nobody. It
// passes with half of those at the moot behind it (whoever bears them a grudge for life is not).
// A foe of the lord comes home once the Lord law turns their way. A killer is never pardoned. In
// winter a camp with no food sends them down to beg: where that law lets them be they are taken
// back, else sent out again; past `snow` days one is found in the snow.
import { list, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { cameTo, mootsOf } from '../colony/index.ts';
import { awake, personOf, removeEntity, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { die } from '../health/index.ts';
import { isWinter, settingOf, weigh } from '../law/index.ts';
import { bandOf, feltAt, heldMemoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { afterLeaving, leaveCamp } from './woods.ts';
import { atCamp, outlawsOf } from './tables.ts';

const nameOf = (ctx: SystemContext, r: EntityRow): string =>
  personOf(ctx.world, r['person'])?.['name'] as string;

/** Each hour while secret: whoever awake comes within sight of the camp finds it. */
export function found(ctx: SystemContext, camp: EntityRow): void {
  const { world, content } = ctx;
  const rows = atCamp(world, camp);
  if (camp['known'] || !rows.length) return;
  const [x, y] = [camp['x'] as number, camp['y'] as number];
  const lit = feltAt(world, content, y * world.map.width + x) < content.defy.outlaw.fire;
  const r = lit ? content.defy.outlaw.smoke : content.life.sight;
  const d = (q: EntityRow) =>
    Math.max(Math.abs((q['x'] as number) - x), Math.abs((q['y'] as number) - y));
  const seer = awake(world)
    .filter((q) => q['z'] === 0 && d(q) <= r && grown(world, content, q))
    .sort((a, b) => d(a) - d(b) || a.id - b.id)[0];
  if (!seer) return;
  camp['known'] = ctx.emit('outlaw.found', {
    causes: [camp['line'] as number],
    actors: [seer.id, ...rows.map((o) => o['person'] as number)],
    data: {
      seer: seer['name'] as string,
      doing: seer['doing'] === 'work' ? 'working nearby' : 'passing near',
      where: camp['where'] as string,
      names: list(rows.map((o) => nameOf(ctx, o))),
      live: rows.length === 1 ? 'lives' : 'live',
    },
  });
}

/** The law that casts out for `act`, whether its setting now lets them be, and the line that set
 * it (0 where it never changed): the Punishment law for a small crime (defy.json `hear.did`) or
 * none (a follower, a foe of the lord), else the Strange ways law. Undefined for a killing, which
 * nothing forgives. */
function lawOver(ctx: SystemContext, act: string) {
  const { world, content } = ctx;
  const { killing, did } = content.defy.hear;
  if (killing.acts.includes(act)) return undefined;
  const { law, watch, drive } = content.gift.seen;
  const def = content.laws.laws.find((d) =>
    !act || act in did ? d.id !== killing.law && d.settings.some((s) => s.punish) : d.id === law,
  );
  if (!def) return undefined;
  const s = settingOf(world, content, def.id);
  const set = (tableOf(world, 'law').find((r) => r['law'] === def.id)?.['line'] as number) ?? 0;
  return { def, s, set, letsBe: !s.punish && s.id !== watch && s.id !== drive };
}

const grudged = (ctx: SystemContext, q: number, about: number): boolean =>
  heldMemoriesOf(ctx.world, q).some(
    (m) =>
      m['about'] === about &&
      bandOf(ctx.content, m['weight'] as number) === 'lasting' &&
      (ctx.content.memories.find((d) => d.id === m['memory'])?.mood ?? 0) < 0,
  );

/** `o` comes home with line `line`. */
function home(ctx: SystemContext, camp: EntityRow, o: EntityRow, line: number): void {
  leaveCamp(ctx, o, 'home');
  afterLeaving(ctx, camp, line);
}

/** The moot held since the last looked at, if any (marked looked at). */
function newMoot(ctx: SystemContext): EntityRow | undefined {
  const m = mootsOf(ctx.world)
    .filter((x) => x['kind'] === 'moot' && x['state'] === 'held' && (x['line'] as number) > 0)
    .at(-1);
  if (!m || (m['at'] as number) <= (ctx.state['pardon'] ?? -1)) return undefined;
  ctx.state['pardon'] = m['at'] as number;
  return m;
}

/** The line a pardon passed is told in: by the Punishment law, or by the Strange ways law. */
function pardonLine(
  ctx: SystemContext,
  o: EntityRow,
  law: NonNullable<ReturnType<typeof lawOver>>,
  [causes, backers, came]: [number[], EntityRow[], number],
): number {
  const name = nameOf(ctx, o);
  const who = o['person'] as number;
  if (law.def.id === ctx.content.gift.seen.law) {
    const why = `the ${law.def.law} is ${law.s.name} now, and ${backers.length} of the ${came} at the moot would have them back`;
    return ctx.emit('outlaw.home', { causes, actors: [who], data: { name, why } });
  }
  return ctx.emit('outlaw.pardoned', {
    causes,
    actors: [who, ...backers.map((q) => q.id)],
    data: { name, setting: law.s.name, came: String(came), for: String(backers.length) },
  });
}

/** Each hour: a moot held since the last looked at hears a pardon for each cast out by a law that
 * has since been set to let them be (once a setting). */
export function pardons(ctx: SystemContext, camp: EntityRow | undefined): void {
  const { world, content } = ctx;
  const m = newMoot(ctx);
  if (!m || !camp) return;
  const came = cameTo(m)
    .map((id) => personOf(world, id))
    .filter((q): q is EntityRow => !!q && q['status'] === 'alive' && grown(world, content, q));
  if (!came.length) return;
  for (const o of atCamp(world, camp)) {
    const law = o['why'] === 'cast' ? lawOver(ctx, o['act'] as string) : undefined;
    if (!law?.letsBe || law.set <= (o['line'] as number) || o['heard'] === law.set) continue;
    o['heard'] = law.set;
    const backers = came.filter((q) => !grudged(ctx, q.id, o['person'] as number));
    const causes = [m['line'] as number, o['line'] as number, law.set];
    if (backers.length * 100 >= came.length * content.defy.outlaw.pardon.half) {
      home(ctx, camp, o, pardonLine(ctx, o, law, [causes, backers, came.length]));
      continue;
    }
    ctx.emit('outlaw.unpardoned', {
      causes,
      actors: [o['person'] as number, ...backers.map((q) => q.id)],
      data: {
        ...{ name: nameOf(ctx, o), setting: law.s.name, came: String(came.length) },
        for: String(backers.length),
      },
    });
  }
}

/** Daily: a foe of the lord comes home once the Lord law is set to one they keep. */
export function lordTurned(ctx: SystemContext, camp: EntityRow): void {
  const { world, content } = ctx;
  const s = settingOf(world, content, content.lord.tithe.law);
  const set =
    (tableOf(world, 'law').find((r) => r['law'] === content.lord.tithe.law)?.['line'] as number) ??
    0;
  for (const o of atCamp(world, camp)) {
    if (o['why'] !== 'lord' || o['setting'] === s.id) continue;
    if (weigh(world, content, o['person'] as number, s).will < content.laws.answer.obey) continue;
    const line = ctx.emit('outlaw.home', {
      causes: [set, o['line'] as number].filter((c) => c > 0),
      actors: [o['person'] as number],
      data: { name: nameOf(ctx, o), why: `the Lord law is ${s.name} now` },
    });
    home(ctx, camp, o, line);
  }
}

/** Daily in winter: with no food for `beg` days they beg at the green; past `snow`, one dies. */
export function winter(ctx: SystemContext, camp: EntityRow): void {
  const { world, content } = ctx;
  const o = content.defy.outlaw;
  const days = camp['hungry'] as number;
  if (!isWinter(world, content) || days < o.beg) return;
  const c = content.calendar;
  const season = ((c.daysPerMonth * c.monthsPerYear) / c.seasons.length) * TICKS_PER_DAY;
  for (const r of atCamp(world, camp)) {
    // Gone home already with someone they followed; once a winter.
    if (!outlawsOf(world).includes(r)) continue;
    if (r['begged'] && world.tick - (r['begged'] as number) < season) continue;
    r['begged'] = world.tick;
    const name = nameOf(ctx, r);
    // A killer is never taken back (q6 A), nor anyone while the law that cast them out holds.
    const back = !!lawOver(ctx, r['act'] as string)?.letsBe;
    const outcome = back
      ? `The valley takes ${name} back.`
      : `${name} is sent back out to the woods.`;
    const line = ctx.emit('outlaw.begged', {
      causes: [camp['line'] as number, r['line'] as number],
      actors: [r['person'] as number],
      data: { name, days: String(days), outcome },
    });
    if (back) home(ctx, camp, r, line);
  }
  const left = atCamp(world, camp);
  if (days < o.snow || !left.length) return;
  const r = left[ctx.rng().int(left.length)]!;
  const p = personOf(world, r['person'])!;
  const causes = [camp['line'] as number, r['line'] as number];
  removeEntity(world, 'outlaw', r.id);
  const at = `in the ${camp['where'] as string}`;
  afterLeaving(ctx, camp, die(ctx, p, 'Found in the snow by the camp.', causes, at));
}
