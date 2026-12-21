// Arms made by want (P8 Slice 2 part 2, V-376 q4, V-076): two trades, each a Work row. The
// armourer (job `armour`, at the forge) makes helms, shields and mail; the bowyer-fletcher (job
// `fletch`, at the carpenter's bench) bows and arrows. Nobody orders arms: a grown-up who stood
// against the pack, fought off an attacker, saw an attack or was ever bitten (fight.json `arms`)
// wants each armour piece they lack, a bow, and with a bow `arrows` arrows. A free able person, one
// a trade at a time, makes the first want (by person, then content order) whose inputs (the first
// of `from` they can fetch) can be reached, at the workplace, for `minutes × 2 × skilled ÷
// (skilled + level)`, and the piece is given to the one it was made for (`arms.made`, citing what
// they lived through).
import type { ArmsMake, EntityRow } from '../core/index.ts';
import { piecesOf } from '../build/index.ts';
import { grown } from '../family/index.ts';
import { arrowsHeld, armsHeld, giveArms, layItem } from '../goods/index.ts';
import { pronouns, woundsOf } from '../health/index.ts';
import { heldMemoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { able, declineIfUnable, fetchKind, goBeside, outranked, people } from '../band/index.ts';
import { practise, priorityLine, reachableOf, skillOf, spotOf, useHeld } from '../band/index.ts';
import { scaled, worked } from '../band/index.ts';

/** One want: who it is for, what to make, from which inputs, and why they want it. */
interface ArmsWant {
  person: EntityRow;
  make: ArmsMake;
  alt: number;
  why: string;
  cause: number;
}

/** Why `p` wants arms, and the line of it: the first held memory of `arms.memories`, else a bite
 * wound; undefined when they have no reason. */
function reasonOf(ctx: SystemContext, p: EntityRow): { why: string; cause: number } | undefined {
  const { world, content } = ctx;
  const a = content.fight.arms;
  const m = heldMemoriesOf(world, p.id).find((r) => a.memories.includes(r['memory'] as string));
  if (m) return { why: a.why[m['memory'] as string] ?? '', cause: m['line'] as number };
  const w = woundsOf(world).find((r) => r['person'] === p.id && r['kind'] === a.bitten);
  return w ? { why: a.why[a.bitten] ?? '', cause: w['line'] as number } : undefined;
}

/** Whether `p` still lacks what `make` makes. */
function lacks(ctx: SystemContext, p: EntityRow, make: ArmsMake): boolean {
  const { world, content } = ctx;
  const bow = content.fight.bows.find((b) => b.arrows.includes(make.item));
  if (!bow) return !armsHeld(world, p.id, make.item).length;
  return (
    armsHeld(world, p.id, bow.item).length > 0 &&
    arrowsHeld(world, content, p.id) < content.fight.arms.arrows
  );
}

/** What `maker` could make now for the trade `job`: the first want whose inputs they can reach. */
function choose(ctx: SystemContext, maker: EntityRow, job: string): ArmsWant | undefined {
  const { world, content } = ctx;
  const makes = content.fight.arms.makes.filter((m) => m.job === job);
  if (!makes.length) return undefined;
  const busy = new Set(
    people(world)
      .filter((q) => q['job'] === job)
      .map((q) => Number(String(q['make']).split(':')[2])),
  );
  for (const person of people(world)) {
    if (person['status'] !== 'alive' || busy.has(person.id) || !grown(world, content, person))
      continue;
    const reason = reasonOf(ctx, person);
    if (!reason) continue;
    for (const make of makes) {
      if (!lacks(ctx, person, make)) continue;
      const alt = make.from.findIndex((ins) =>
        ins.every((i) => reachableOf(ctx, maker, i.kind) >= i.count),
      );
      if (alt >= 0) return { person, make, alt, ...reason };
    }
  }
  return undefined;
}

/** The workplace of the trade `job` (its jobs.json `workplace` piece, built). */
function placeOf(ctx: SystemContext, job: string): EntityRow | undefined {
  const where = ctx.content.jobs.find((j) => j.id === job)?.workplace ?? '';
  return piecesOf(ctx.world, where)[0];
}

const stop = (p: EntityRow): false => {
  Object.assign(p, { job: '', plan: 0, target: -1, work: 0, make: '' });
  return false;
};

/** Takes up the trade `job` when its workplace stands and someone wants what it makes. */
function takeUp(ctx: SystemContext, p: EntityRow, job: string): boolean {
  const { world, content } = ctx;
  if (!able(content, p, job)) {
    declineIfUnable(ctx, p, job);
    return false;
  }
  const at = placeOf(ctx, job);
  if (!at || people(world).some((q) => q.id !== p.id && q['job'] === job)) return false;
  if (outranked(ctx, p, job, (q) => !!choose(ctx, q, job))) return false;
  const want = choose(ctx, p, job);
  if (!want) return false;
  const level = skillOf(world, p, content.jobs.find((j) => j.id === job)?.skill ?? '');
  const skilled = content.clothes.tailor.skilled;
  p['took'] = priorityLine(world, p.id, job) ?? 0;
  Object.assign(p, {
    // `make` is `item:alternative:person` (fetching uses `target` for the stack walked to).
    ...{ job, plan: at.id, target: -1, make: `${want.make.item}:${want.alt}:${want.person.id}` },
    work: scaled(ctx, p, job, Math.ceil((want.make.minutes * 2 * skilled) / (skilled + level))),
  });
  return arming(ctx, p);
}

export const takeUpArmouring = (ctx: SystemContext, p: EntityRow): boolean =>
  takeUp(ctx, p, 'armour');
export const takeUpFletching = (ctx: SystemContext, p: EntityRow): boolean =>
  takeUp(ctx, p, 'fletch');

/** "a helm", "12 bone-headed arrows". */
function whatOf(ctx: SystemContext, make: ArmsMake): string {
  const name = ctx.content.items.find((i) => i.id === make.item)?.name ?? make.item;
  if (make.count > 1) return `${make.count} ${name}`;
  return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
}

/** One minute at an arms trade; false when it is done or cannot be done. */
export function arming(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const job = p['job'] as string;
  const [item, alt, of] = String(p['make']).split(':');
  const make = content.fight.arms.makes.find((m) => m.item === item && m.job === job);
  const from = make?.from[Number(alt)];
  const at = piecesOf(world).find((f) => f.id === p['plan']);
  const person = people(world).find((q) => q.id === Number(of) && q['status'] === 'alive');
  if (!make || !from || !at || !person) return stop(p);
  for (const input of from) {
    const got = fetchKind(ctx, p, input.kind, input.count);
    if (got === 'none') return stop(p);
    if (got === 'walking') return true;
  }
  const [x, y] = [at['x'] as number, at['y'] as number];
  const here = spotOf(p);
  if (!(here.z === 0 && Math.abs(here.x - x) + Math.abs(here.y - y) <= 1))
    return goBeside(ctx, p, x, y) || stop(p);
  p['work'] = (p['work'] as number) - 1;
  worked(ctx, p, job);
  practise(ctx, p, content.jobs.find((j) => j.id === job)?.skill ?? '', p['took'] as number);
  if ((p['work'] as number) > 0) return true;
  for (const input of from) useHeld(ctx, p, input.kind, input.count);
  finish(ctx, p, person, make);
  stop(p);
  return true;
}

/** The piece is made: `arms.made`, citing why it was wanted, and it is theirs. */
function finish(ctx: SystemContext, p: EntityRow, person: EntityRow, make: ArmsMake): void {
  const { world, content } = ctx;
  const reason = reasonOf(ctx, person);
  const line = ctx.emit('arms.made', {
    causes: [reason?.cause ?? 0, p['took'] as number].filter((c) => c > 0),
    actors: [p.id, person.id],
    data: {
      made: content.fight.arms.words
        .replace('{name}', p['name'] as string)
        .replace('{what}', whatOf(ctx, make))
        .replace(
          '{for}',
          person.id === p.id ? `${pronouns(p).them}self` : (person['name'] as string),
        )
        .replace('{why}', reason?.why ?? ''),
    },
  });
  const wants = lacks(ctx, person, make);
  const id = layItem(world, { kind: make.item, count: make.count, ...spotOf(p), made: line });
  // Got one meanwhile: the piece is left at the workplace for the store.
  if (!wants) return;
  giveArms(
    world,
    (world.entities['item'] ?? []).find((i) => i.id === id)!,
    person.id,
  );
}
