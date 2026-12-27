// The hedge-witch (P7 Slice 2, V-330 q1 and defaults). From the gift's `witch.from`th year, at
// the strangers' hour on the first day of a spring or summer month, while the valley has a reason
// (gift `witchReason`: word of an untaught Gifted's seen sign, or the green a morning's walk from
// an aura spot), a hedge-witch may come, `odds` in 100, at most one a year and never while a
// master or another hedge-witch is about. She is a grown woman or man of a neighbouring people,
// Gifted (now and then strong) of the reason's school, taught, a healer by trade. She walks in
// as a wandering master does (band `walkIn`) and asks at the green for a bed and food for a
// season (masters.ts `mastersAsk`, settled as a guest, guests.ts); taking it up or letting it
// pass is the player's lever. Staying, she teaches every Gifted of her school (gift `learn.ts`).
// At her season's end she names whom she taught; she is talked over only if a pupil of her
// school is unfinished or the spot is near, else she goes on her way.
import { clockAt, list, type EntityRow, type RngStream } from '../core/index.ts';
import { sendBack, walkIn, type Walker } from '../band/index.ts';
import { householdOf } from '../build/index.ts';
import { people, personOf } from '../entity/index.ts';
import {
  giveWitchGift,
  isWitch,
  waysNow,
  witchKeeps,
  witchPupilFor,
  witchPupils,
  witchReason,
} from '../gift/index.ts';
import { grown } from '../family/index.ts';
import { pronouns } from '../health/index.ts';
import { neighboursOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { about } from './masters.ts';

type WitchWhy = NonNullable<ReturnType<typeof witchReason>>;

export { isWitch };

/** Hourly: on a spring or summer month's first day, at the strangers' hour, a hedge-witch may
 * come. Returns the year the last one came. */
export function witchesCome(ctx: SystemContext, last: number): number {
  const { world, content } = ctx;
  const w = content.gift.witch;
  const c = clockAt(world.tick, content.calendar);
  if (c.year < w.from || c.year === last || c.day !== 1 || !w.months.includes(c.month)) return last;
  if (c.hour !== content.strangers.draw.hour || c.minute !== 0) return last;
  if (people(world).some((p) => about(content, p))) return last;
  const why = witchReason(world, content);
  if (!why) return last;
  const rng = ctx.rng();
  if (rng.int(100) >= w.odds) return last;
  return comes(ctx, rng, why) ? c.year : last;
}

/** A hedge-witch is drawn and sets off from a neighbour; none with no neighbour or edge. */
export function comes(ctx: SystemContext, rng: RngStream, why: WitchWhy): EntityRow | undefined {
  const { world, content } = ctx;
  const w = content.gift.witch;
  const near = neighboursOf(world.seed, content);
  if (!near.length) return undefined;
  const n = rng.pick(near);
  const tier = rng.int(100) < w.strong ? 'strong' : 'gifted';
  const def = content.tiers.find((t) => t.id === tier)!;
  const power = rng.between(def.minPower, def.maxPower);
  const say = (p: EntityRow) =>
    ctx.emit('witch.came', {
      causes: [why.cite].filter((l) => l > 0),
      actors: [p.id],
      data: {
        name: p['name'] as string,
        place: n.name,
        dir: n.dir,
        why: why.why.replace('{place}', n.name),
      },
    });
  const walker: Walker = {
    home: { name: n.name, culture: n.culture, days: n.days, dir: n.dir },
    ...{ skill: w.skill, level: rng.between(w.level[0]!, w.level[1]!), reach: w.reach, say },
    extra: { master: w.noun, way: '' },
  };
  const p = walkIn(ctx, rng, walker);
  if (p) giveWitchGift(ctx, p, { tier, school: why.school, power }, p['arrived'] as number);
  return p;
}

/** Her ask unanswered on its day (P7 balance, V-369): the household of a Gifted she could teach
 * keeps her for the season, unless the Strange ways law drives the Gifted out. Sets the ask's
 * `answer` to the line (taken, at no priority); false (and she walks on) with no such household. */
export function witchKept(ctx: SystemContext, a: EntityRow, p: EntityRow): boolean {
  const { world, content } = ctx;
  if (!isWitch(ctx, p) || waysNow(world, content) === content.gift.seen.drive) return false;
  const pupil = witchPupilFor(world, content, p);
  if (!pupil) return false;
  // A child's parent, else a grown-up of their household (a newcomer's child may have no parent
  // on record).
  const keepers = [pupil['mother'], pupil['father'], ...householdOf(world, pupil.id)]
    .map((id) => personOf(world, id as number))
    .filter((q) => q?.['status'] === 'alive' && grown(world, content, q));
  const host = grown(world, content, pupil) ? pupil : keepers[0];
  if (!host) return false;
  const line = ctx.emit('witch.kept', {
    causes: [a['line'] as number],
    actors: [p.id, host.id, ...(host === pupil ? [] : [pupil.id])],
    data: {
      ...{ name: p['name'] as string, host: host['name'] as string, them: pronouns(p).them },
      pupil: host === pupil ? pronouns(pupil).their : `${pupil['name'] as string}'s`,
    },
  });
  Object.assign(a, { state: 'taken', answer: line });
  return true;
}

/** Her season over: whom she taught, and whether the colony talks her over or she goes on. */
export function witchTaught(ctx: SystemContext, a: EntityRow, p: EntityRow): number {
  const { world, content } = ctx;
  if (p['status'] !== 'alive') return 0;
  const words = content.gift.words;
  const pupils = witchPupils(world, p, a['answer'] as number);
  const she = p['sex'] === 'f';
  const keeps = witchKeeps(world, content, p);
  const then = keeps
    ? she
      ? words['talk']
      : words['talkm']
    : she
      ? words['goes']
      : words['goesm'];
  return ctx.emit('witch.taught', {
    causes: [a['line'] as number],
    actors: [p.id, ...pupils.map((q) => q.id)],
    data: {
      ...{
        name: p['name'] as string,
        whose: pronouns(p).their.replace(/^./, (x) => x.toUpperCase()),
      },
      taught: pupils.length
        ? (words['taught'] ?? '').replace('{names}', list(pupils.map((q) => q['name'] as string)))
        : (words['nopupil'] ?? ''),
      then: then ?? '',
    },
  });
}

/** After her season: with nothing to keep her, she goes home rather than be talked over. */
export function witchGoes(ctx: SystemContext, p: EntityRow): void {
  if (p['status'] !== 'stranger' || witchKeeps(ctx.world, ctx.content, p)) return;
  sendBack(ctx, [p]);
}
