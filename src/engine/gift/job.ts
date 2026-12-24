// The work of the gift (P7 Slice 3 part 3, V-332 q1): a Work sheet job only the taught, grown
// Gifted can take up, at their priority for it like any job (V-041). A life Gifted goes to sit
// `sit` minutes beside the nearest hurt or sick person a spell of theirs has not yet touched (the
// hourly cast, cast.ts, lays it); a fire Gifted, from hour `warmFrom` in a frost, goes to the
// hearth of a lived-in house not their own and not yet warmed tonight. Taken up only while they
// could cast, or when the hurt could die of it (an overcast).
import { TICKS_PER_DAY, TICKS_PER_HOUR, type EntityRow } from '../core/index.ts';
import { foulWells, houseAt, mainOf, wellOfFoul } from '../build/index.ts';
import { CLEAN_JOB } from '../crafts/index.ts';
import { goBeside, spotOf, walkTo } from '../band/index.ts';
import { grown } from '../family/index.ts';
import { firesOf, pieceOfFire } from '../fire/index.ts';
import { bodyOf, homeHouse } from '../health/index.ts';
import { people, wardOn, entityOf } from '../entity/index.ts';
import { canReach } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { castable, left, tired } from './cast.ts';
import { deadly, healTarget, hurtOf, warded } from './heal.ts';
import { giftOf, isGifted } from './tables.ts';
import { warmFire } from './warm.ts';

const far = (a: EntityRow, b: EntityRow): number =>
  Math.max(
    Math.abs((a['x'] as number) - (b['x'] as number)),
    Math.abs((a['y'] as number) - (b['y'] as number)),
  ) +
  Math.abs((a['z'] as number) - (b['z'] as number)) * 100;

/** The others already at the work of the gift, by what they went to. */
const takenBy = (ctx: SystemContext, p: EntityRow, what: string): Set<number> =>
  new Set(
    people(ctx.world)
      .filter((q) => q.id !== p.id && q['job'] === ctx.content.gift.cast.job.id)
      .filter((q) => q['what'] === what)
      .map((q) => q['target'] as number),
  );

/** The spells of `does` that `p` knows and may cast. */
const spellsFor = (ctx: SystemContext, g: EntityRow, p: EntityRow, does: string): string[] =>
  castable(ctx, g, p).filter((s) => ctx.content.gift.cast.spells[s]?.does === does);

/** Goes to the nearest hurt or sick person a heal spell of theirs could help; true when on the
 * way. One who cannot cast now goes only to a wound or sickness that could kill. */
function toHeal(ctx: SystemContext, g: EntityRow, p: EntityRow, may: boolean): boolean {
  const { world, content } = ctx;
  const spells = spellsFor(ctx, g, p, 'heal');
  if (!spells.length) return false;
  const busy = takenBy(ctx, p, 'heal');
  const worth = (q: EntityRow) =>
    spells.some((s) => {
      const hurt = hurtOf(ctx, q, s);
      if (!hurt) return false;
      if (may) return true;
      return hurt.wound ? deadly(ctx, hurt.wound) : !!hurt.bout!['grave'];
    });
  const from = spotOf(p);
  const q = people(world)
    .filter((q) => q.id !== p.id && q['status'] === 'alive' && !busy.has(q.id))
    .filter((q) => !bodyOf(world, q.id)?.['carrier'])
    .filter((q) => !warded(ctx, p, q) && worth(q) && canReach(content, world.map, from, spotOf(q)))
    .sort((a, b) => far(a, p) - far(b, p) || a.id - b.id)[0];
  if (!q || !walkTo(ctx, p, spotOf(q))) return false;
  Object.assign(p, { job: content.gift.cast.job.id, what: 'heal', target: q.id, work: 0 });
  return true;
}

/** The hearths of lived-in houses other than `p`'s own, not yet warmed tonight. */
function hearthsToWarm(ctx: SystemContext, p: EntityRow): EntityRow[] {
  const { world, content } = ctx;
  const own = homeHouse(world, content, p);
  const homes = new Set(
    people(world)
      .filter((q) => q['status'] === 'alive')
      .map((q) => homeHouse(world, content, q))
      .filter((h) => h && h !== own),
  );
  return firesOf(world).filter((f) => {
    const piece = pieceOfFire(world, f);
    if (!piece || ((f['warm'] as number) ?? 0) > world.tick) return false;
    const h = houseAt(world, piece['x'] as number, piece['y'] as number);
    // A warded door lets no spell across (P7 Slice 6).
    return !!h && homes.has(mainOf(world, h).id) && !wardOn(world, mainOf(world, h).id);
  });
}

/** From `warmFrom` in a frost, goes to the nearest hearth to warm; true when on the way. */
function toWarm(ctx: SystemContext, g: EntityRow, p: EntityRow): boolean {
  const { world, content } = ctx;
  const job = content.gift.cast.job;
  const hour = Math.floor((world.tick % TICKS_PER_DAY) / TICKS_PER_HOUR);
  if (hour < job.warmFrom || !spellsFor(ctx, g, p, 'warm').length) return false;
  const busy = takenBy(ctx, p, 'warm');
  const w = world.map.width;
  const from = spotOf(p);
  const fire = hearthsToWarm(ctx, p)
    .filter((f) => !busy.has(f.id))
    .map((f) => ({ f, piece: pieceOfFire(world, f)! }))
    .filter(({ f, piece }) => warmFire(ctx, f, (piece['y'] as number) * w + (piece['x'] as number)))
    .filter(({ piece }) => canReach(content, world.map, from, spotOf(piece)))
    .sort((a, b) => far(a.piece, p) - far(b.piece, p) || a.f.id - b.f.id)[0];
  if (!fire || !walkTo(ctx, p, spotOf(fire.piece))) return false;
  Object.assign(p, { job: job.id, what: 'warm', target: fire.f.id, work: 0 });
  return true;
}

/** Goes beside the nearest foul well nobody is cleaning or sweetening; true when on the way. */
function toWell(ctx: SystemContext, g: EntityRow, p: EntityRow): boolean {
  const { world, content } = ctx;
  if (!spellsFor(ctx, g, p, 'sweeten').length) return false;
  const busy = takenBy(ctx, p, 'well');
  for (const q of people(world)) if (q['job'] === CLEAN_JOB) busy.add(q['plan'] as number);
  const map = world.map;
  const row = foulWells(world)
    .filter((r) => !busy.has(r.id))
    .map((r) => ({ r, w: wellOfFoul(world, r) }))
    .filter(({ w }) => !!w && !map.wet[(w['y'] as number) * map.width + (w['x'] as number)])
    .sort((a, b) => far(a.w!, p) - far(b.w!, p) || a.r.id - b.r.id)[0];
  if (!row || !goBeside(ctx, p, row.w!['x'] as number, row.w!['y'] as number)) return false;
  Object.assign(p, { job: content.gift.cast.job.id, what: 'well', target: row.r.id, work: 0 });
  return true;
}

/** The Work sheet's row for the work of the gift: only a taught, grown Gifted takes it up. */
export function takeUpGift(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const g = giftOf(world, p.id);
  if (!g?.['taught'] || !isGifted(content, g['tier'] as string)) return false;
  if (!grown(world, content, p)) return false;
  const may = !tired(ctx, p) && castable(ctx, g, p).some((s) => left(ctx, g, s) > 0);
  return toHeal(ctx, g, p, may) || (may && (toWell(ctx, g, p) || toWarm(ctx, g, p)));
}

const stop = (p: EntityRow): false => {
  Object.assign(p, { job: '', what: '', target: -1, work: 0 });
  return false;
};

/** A minute of it, once there: sitting by the hurt until a spell is laid or `sit` minutes pass;
 * at a hearth, warming it at once. False when it is over. */
export function giftMinute(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const g = giftOf(world, p.id);
  if (!g) return stop(p);
  if (p['what'] === 'warm') return warmAt(ctx, p);
  if (p['what'] === 'well') return wellAt(ctx, p);
  const q = entityOf(world, 'person', p['target'] as number);
  const may = !tired(ctx, p);
  const still =
    q &&
    spellsFor(ctx, g, p, 'heal').some((s) => {
      const t = healTarget(ctx, p, s);
      return t && ((may && left(ctx, g, s) > 0) || t.hard);
    });
  p['work'] = (p['work'] as number) + 1;
  if (!still || (p['work'] as number) > content.gift.cast.job.sit) return stop(p);
  return true;
}

/** At the hearth: the cast is the hourly one's, so wait there till the hour turns, then go. */
function warmAt(ctx: SystemContext, p: EntityRow): boolean {
  const f = entityOf(ctx.world, 'fire', p['target'] as number);
  p['work'] = (p['work'] as number) + 1;
  const done = !f || ((f['warm'] as number) ?? 0) > ctx.world.tick;
  return done || (p['work'] as number) > TICKS_PER_HOUR ? stop(p) : true;
}

/** Beside the foul well till the hour's cast sweetens it, an hour at most. */
function wellAt(ctx: SystemContext, p: EntityRow): boolean {
  if (!(p['path'] as number[]).length) p['work'] = (p['work'] as number) + 1;
  const foul = foulWells(ctx.world).some((r) => r.id === p['target']);
  return !foul || (p['work'] as number) > TICKS_PER_HOUR ? stop(p) : true;
}
