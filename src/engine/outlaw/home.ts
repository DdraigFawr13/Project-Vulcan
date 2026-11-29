// Found out and coming home (6E Slice 3, V-261 q6 A). The camp is secret until someone comes
// within sight of it (the smoke seen from farther while its fire burns): a line the tales copy.
// A pardon is heard at the first moot after the Punishment law is set to None, for someone cast
// out for a theft or a brawl: it passes with half of those at the moot behind it (whoever bears
// them a grudge for life is not). A foe of the lord comes home once the Lord law turns their way.
// A killer is never pardoned. In winter a camp with no food sends them down to beg: under None
// they are taken back, else sent out again; past `snow` days one is found in the snow.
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

/** The Punishment law (the one for small crimes) and its setting in force. */
function punishment(ctx: SystemContext) {
  const k = ctx.content.defy.hear.killing.law;
  const def = ctx.content.laws.laws.find((d) => d.id !== k && d.settings.some((s) => s.punish));
  return def ? { def, s: settingOf(ctx.world, ctx.content, def.id) } : undefined;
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

/** Each hour: a moot held since the last looked at, under a Punishment law of None, hears a
 * pardon for each cast out for a small crime (once a setting). */
export function pardons(ctx: SystemContext, camp: EntityRow | undefined): void {
  const { world, content } = ctx;
  const m = newMoot(ctx);
  if (!m) return;
  const law = punishment(ctx);
  if (!camp || !law || law.s.punish) return;
  const set = (tableOf(world, 'law').find((r) => r['law'] === law.def.id)?.['line'] as number) ?? 0;
  const came = cameTo(m)
    .map((id) => personOf(world, id))
    .filter((q): q is EntityRow => !!q && q['status'] === 'alive' && grown(world, content, q));
  if (!came.length) return;
  const killings = content.defy.hear.killing.acts;
  for (const o of atCamp(world, camp)) {
    const heard = !!set && o['heard'] === set;
    if (o['why'] !== 'cast' || killings.includes(o['act'] as string) || heard) continue;
    o['heard'] = set;
    const backers = came.filter((q) => !grudged(ctx, q.id, o['person'] as number));
    const pass = backers.length * 100 >= came.length * content.defy.outlaw.pardon.half;
    const line = ctx.emit(pass ? 'outlaw.pardoned' : 'outlaw.unpardoned', {
      causes: [m['line'] as number, o['line'] as number, set].filter((c) => c > 0),
      actors: [o['person'] as number, ...backers.map((q) => q.id)],
      data: {
        ...{ name: nameOf(ctx, o), setting: law.s.name, came: String(came.length) },
        for: String(backers.length),
      },
    });
    if (pass) home(ctx, camp, o, line);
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
  const law = punishment(ctx);
  const c = content.calendar;
  const season = ((c.daysPerMonth * c.monthsPerYear) / c.seasons.length) * TICKS_PER_DAY;
  const killings = content.defy.hear.killing.acts;
  for (const r of atCamp(world, camp)) {
    // Gone home already with someone they followed; once a winter.
    if (!outlawsOf(world).includes(r)) continue;
    if (r['begged'] && world.tick - (r['begged'] as number) < season) continue;
    r['begged'] = world.tick;
    const name = nameOf(ctx, r);
    // A killer is never taken back (q6 A).
    const back = !law?.s.punish && !killings.includes(r['act'] as string);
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
