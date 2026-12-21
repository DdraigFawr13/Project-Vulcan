// The camp's life (6E Slice 3, V-261 q3 A, q5 A): each day the camp eats and lives off the land
// by the season, and poaches in the lord's forest when its food runs short; at night, with under
// `raid.below` days' food, one of them raids, the lord's foes the tithe barn first, else the store
// (free stacks only: never a home, never what a child holds); in the evening kin or a close
// friend may bring food out. Seen, a raid or the help is a crime heard at the moot (defy
// `charge`), and someone who sees the lord wronged may tell his reeve.
import { clockAt, list, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { barnSpot, houseAt } from '../build/index.ts';
import { talkersOf } from '../colony/index.ts';
import { charge, leavingOf } from '../defy/index.ts';
import { alive, awake, kinOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import {
  backToBarn,
  barnOf,
  fromBarn,
  inStore,
  itemsAt,
  itemsOf,
  layItem,
  takeFrom,
} from '../goods/index.ts';
import { fightRaid } from '../herding/index.ts';
import { lordName, lordRow } from '../lord/index.ts';
import { bandOf, heldMemoriesOf } from '../needs/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { atCamp, daysOf, secretOf } from './tables.ts';

/** Whether the last time (`at`, 0 for never) was under `days` days before `tick`. */
const soon = (tick: number, at: unknown, days: number): boolean =>
  !!at && tick - (at as number) < days * TICKS_PER_DAY;

/** The grown-ups awake within `r` tiles of `at` on its level, nearest first. */
export function seersAt(ctx: SystemContext, at: Spot, r: number): EntityRow[] {
  const d = (q: EntityRow) =>
    Math.max(Math.abs((q['x'] as number) - at.x), Math.abs((q['y'] as number) - at.y));
  return awake(ctx.world)
    .filter((q) => q['z'] === at.z && d(q) <= r && grown(ctx.world, ctx.content, q))
    .sort((a, b) => d(a) - d(b) || a.id - b.id);
}

/** "only 1 day's", "no" food: what the camp holds, for a line. */
function foodWords(ctx: SystemContext, camp: EntityRow, n: number): string {
  const days = daysOf(ctx.content, camp['food'] as number, n);
  return days ? `only ${days} day${days === 1 ? "'s" : "s'"}` : 'no';
}

const namesOf = (ctx: SystemContext, rows: readonly EntityRow[]): string =>
  list(rows.map((r) => personOf(ctx.world, r['person'])?.['name'] as string));

/** Someone who saw the lord wronged, for the reeve's next visit (q7 A). */
function noteFoe(camp: EntityRow, seen: readonly EntityRow[], line: number, deed: string) {
  camp['tell'] = [...new Set([...(camp['tell'] as number[]), ...seen.map((q) => q.id)])];
  camp['tellLines'] = [...(camp['tellLines'] as number[]), line].slice(-8);
  const deeds = new Set(((camp['deeds'] as string) || '').split('|').filter(Boolean));
  camp['deeds'] = [...deeds.add(deed)].join('|');
}

/** Food the land gives the camp today, by the season, a member at a time. */
function landGives(ctx: SystemContext, n: number): number {
  const o = ctx.content.defy.outlaw;
  const { calendar } = ctx.content;
  const season = calendar.seasons[clockAt(ctx.world.tick, calendar).season]!;
  const share = o.food.eat * (o.food.yield[season] ?? 100);
  let got = 0;
  for (let k = 0; k < n; k++)
    got += Math.floor(share / 100) + (ctx.rng().int(100) < share % 100 ? 1 : 0);
  return got;
}

/** Short of food, the camp poaches in the lord's forest if its middle is within reach. */
function poach(ctx: SystemContext, camp: EntityRow, rows: EntityRow[]): void {
  const { world, content } = ctx;
  const o = content.defy.outlaw;
  const lord = lordRow(world);
  if (!lord?.['named'] || lord['granted'] || (lord['fx'] as number) < 0) return;
  const at = { x: lord['fx'] as number, y: lord['fy'] as number, z: 0 };
  const far = Math.max(
    Math.abs(at.x - (camp['x'] as number)),
    Math.abs(at.y - (camp['y'] as number)),
  );
  if (far > o.poach.reach || soon(world.tick, camp['poached'], o.poach.every)) return;
  const seen = seersAt(ctx, at, content.life.sight).slice(0, 1);
  const line = ctx.emit('outlaw.poached', {
    causes: [camp['line'] as number],
    actors: [...rows.map((r) => r['person'] as number), ...seen.map((q) => q.id)],
    data: {
      ...{ names: namesOf(ctx, rows), lord: lordName(lord), where: camp['where'] as string },
      ...{ food: foodWords(ctx, camp, rows.length), secret: secretOf(camp) },
      seen: seen.length ? ` ${seen[0]!['name'] as string} sees them.` : '',
    },
  });
  camp['food'] = (camp['food'] as number) + o.poach.food * rows.length;
  camp['poached'] = world.tick;
  if (seen.length) noteFoe(camp, seen, line, 'poach in his forest');
}

/** The camp's day: it eats, the land gives, and short of food it poaches. */
export function campDay(ctx: SystemContext, camp: EntityRow): void {
  const o = ctx.content.defy.outlaw;
  const rows = atCamp(ctx.world, camp);
  if (!rows.length) return;
  const need = o.food.eat * rows.length;
  const food = (camp['food'] as number) + landGives(ctx, rows.length);
  camp['hungry'] = food < need ? (camp['hungry'] as number) + 1 : 0;
  camp['food'] = Math.max(0, food - need);
  if (daysOf(ctx.content, camp['food'] as number, rows.length) < o.raid.below)
    poach(ctx, camp, rows);
}

/** Free food stacks (no holder, no state, not seed kept back): in the store, else (a young
 * valley with no store yet) lying free on open ground outside any house. */
function freeFood(ctx: SystemContext): EntityRow[] {
  const { world, content } = ctx;
  const food = itemsOf(world).filter(
    (i) =>
      !i['holder'] &&
      !i['owner'] &&
      !i['state'] &&
      i['z'] === 0 &&
      !!content.life.eat[i['kind'] as string] &&
      !content.life.lastResort.includes(i['kind'] as string),
  );
  const at = (i: EntityRow) => [i['x'] as number, i['y'] as number, i['z'] as number] as const;
  const stored = food.filter((i) => inStore(world, ...at(i)));
  return stored.length
    ? stored
    : food.filter((i) => !houseAt(world, i['x'] as number, i['y'] as number));
}

/** The most plentiful free food's kind and where a stack of it lies. */
function storeFood(
  ctx: SystemContext,
): { kind: string; at: Spot; stacks: EntityRow[] } | undefined {
  const food = freeFood(ctx);
  const n = new Map<string, number>();
  for (const i of food)
    n.set(i['kind'] as string, (n.get(i['kind'] as string) ?? 0) + (i['count'] as number));
  const kind = [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0];
  if (!kind) return undefined;
  const stacks = food.filter((i) => i['kind'] === kind).sort((a, b) => a.id - b.id);
  const i = stacks[0]!;
  return { kind, at: { x: i['x'] as number, y: i['y'] as number, z: 0 }, stacks };
}

/** Where a raid took goods from, so they can go back if the raider drops them. */
interface Took {
  x: number;
  y: number;
  n: number;
}

/** Takes up to `n` from the stacks; how many. Each take is noted in `from` when given. */
function takeStacks(
  ctx: SystemContext,
  stacks: readonly EntityRow[],
  n: number,
  from: Took[] = [],
): number {
  let got = 0;
  for (const i of stacks) {
    if (got >= n) break;
    const [x, y] = [i['x'] as number, i['y'] as number];
    const took = takeFrom(ctx.world, i, n - got);
    from.push({ x, y, n: took });
    got += took;
  }
  return got;
}

/** Goods a caught raider dropped go back where they were taken: into the barn's lord's share, or
 * onto the store stacks they came from (one stack of a kind on a tile), else laid there anew. */
function putBack(ctx: SystemContext, t: NonNullable<ReturnType<typeof takeFor>>, line: number) {
  const { world } = ctx;
  if (t.barn && backToBarn(world, t.kind, t.got)) return;
  const from: Took[] = t.from.length ? t.from : [{ x: t.at.x, y: t.at.y, n: t.got }];
  for (const f of from) {
    const s = itemsAt(world, f.x, f.y, 0).find((i) => i['kind'] === t.kind);
    if (s) s['count'] = (s['count'] as number) + f.n;
    else layItem(world, { kind: t.kind, count: f.n, x: f.x, y: f.y, z: 0, made: line }, {});
  }
}

const itemName = (ctx: SystemContext, kind: string): string =>
  (ctx.content.items.find((d) => d.id === kind)?.name ?? kind).toLowerCase();

/** What a raid takes: from the barn for the lord's foes while it holds food, else the store. */
function takeFor(ctx: SystemContext, foe: boolean, mouths: number) {
  const { world, content } = ctx;
  const n = content.defy.outlaw.raid.count * mouths;
  const barn = barnOf(world)
    .filter((b) => content.life.eat[b.kind] && !content.life.lastResort.includes(b.kind))
    .sort((a, b) => b.count - a.count)[0];
  const at = barnSpot(world);
  const from: Took[] = [];
  if (foe && barn && at)
    return { kind: barn.kind, got: fromBarn(world, barn.kind, n), at, barn: true, from };
  const s = storeFood(ctx);
  if (!s) return undefined;
  return { kind: s.kind, got: takeStacks(ctx, s.stacks, n, from), at: s.at, barn: false, from };
}

/** At night with under `raid.below` days' food, one of the camp raids. */
export function raid(ctx: SystemContext, camp: EntityRow): void {
  const { world, content } = ctx;
  const o = content.defy.outlaw;
  const rows = atCamp(world, camp);
  if (!rows.length || daysOf(content, camp['food'] as number, rows.length) >= o.raid.below) return;
  if (soon(world.tick, camp['raided'], o.raid.every)) return;
  const r = rows[ctx.rng().int(rows.length)]!;
  const p = personOf(world, r['person'])!;
  const foe = rows.some((x) => x['why'] === 'lord');
  const t = takeFor(ctx, foe, rows.length);
  if (!t?.got) return;
  const seers = seersAt(ctx, t.at, content.life.sight).filter((q) => q.id !== p.id);
  const seen = seers.slice(0, 1);
  const line = ctx.emit('outlaw.raided', {
    causes: [r['line'] as number, camp['line'] as number].filter((c) => c > 0),
    actors: [p.id, ...seen.map((q) => q.id)],
    data: {
      ...{ name: p['name'] as string, goods: `${t.got} ${itemName(ctx, t.kind)}` },
      ...{ from: t.barn ? "the lord's tithe barn" : 'the store', where: camp['where'] as string },
      ...{ food: foodWords(ctx, camp, rows.length), secret: secretOf(camp) },
      seen: seen.length ? ` ${seen[0]!['name'] as string} sees it.` : '',
    },
  });
  camp['raided'] = world.tick;
  if (!seen.length) {
    camp['food'] = (camp['food'] as number) + t.got;
    return;
  }
  // Caught at it (P8 Slice 2, V-376 q3): those who see it may stand; struck or outnumbered, the
  // outlaw drops what they took and runs.
  const goods = itemName(ctx, t.kind);
  const fought = fightRaid(ctx, p, t.at, seers, goods, line);
  if (fought?.ended === 'fled') putBack(ctx, t, fought.line);
  else camp['food'] = (camp['food'] as number) + t.got;
  charge(ctx, p, t.barn ? 'hid' : 'took', { caught: line, deed: line }, seen, { count: t.got });
  if (t.barn) noteFoe(camp, seen, line, 'strike at his tithe barn');
}

/** What outlaw `o` is to helper `h`: "Rurikin's spouse". */
function tieOf(h: EntityRow, o: EntityRow): string {
  const rel =
    o.id === h['partner']
      ? 'spouse'
      : o.id === h['mother']
        ? 'mother'
        : o.id === h['father']
          ? 'father'
          : o['mother'] === h.id || o['father'] === h.id
            ? o['sex'] === 'female'
              ? 'daughter'
              : 'son'
            : 'friend';
  return `${h['name'] as string}'s ${rel}`;
}

/** Whether `h` bears outlaw `p` a grudge for life. */
const grudges = (ctx: SystemContext, h: EntityRow, p: EntityRow): boolean =>
  heldMemoriesOf(ctx.world, h.id).some(
    (m) =>
      m['about'] === p.id &&
      bandOf(ctx.content, m['weight'] as number) === 'lasting' &&
      (ctx.content.memories.find((d) => d.id === m['memory'])?.mood ?? 0) < 0,
  );

/** Who might bring food out: each grown-up here (not leaving) paired with an outlaw at the camp
 * they are kin or a close friend of and bear no grudge for life. */
function helpers(ctx: SystemContext, rows: readonly EntityRow[]): [EntityRow, EntityRow][] {
  const { world, content } = ctx;
  const pairs: [EntityRow, EntityRow][] = [];
  for (const h of alive(world)) {
    if (!grown(world, content, h) || leavingOf(world, h.id)) continue;
    const talk = talkersOf(world, content, h);
    for (const r of rows) {
      const p = personOf(world, r['person'])!;
      if ((kinOf(world, h, p.id) || talk.includes(p.id)) && !grudges(ctx, h, p)) pairs.push([h, p]);
    }
  }
  return pairs;
}

/** In the evening, with the camp short, kin or a close friend may bring food out. */
export function help(ctx: SystemContext, camp: EntityRow): void {
  const { world, content } = ctx;
  const o = content.defy.outlaw;
  const rows = atCamp(world, camp);
  if (!rows.length || daysOf(content, camp['food'] as number, rows.length) >= o.help.below) return;
  if (soon(world.tick, camp['helped'], o.help.every)) return;
  const pairs = helpers(ctx, rows);
  if (!pairs.length) return;
  const [h, p] = pairs[ctx.rng().int(pairs.length)]!;
  const s = storeFood(ctx);
  const got = s ? takeStacks(ctx, s.stacks, o.help.count) : 0;
  if (!s || !got) return;
  const seen = seersAt(
    ctx,
    { x: h['x'] as number, y: h['y'] as number, z: h['z'] as number },
    content.life.sight,
  )
    .filter((q) => q.id !== h.id)
    .slice(0, 1);
  const line = ctx.emit('outlaw.helped', {
    causes: [camp['line'] as number],
    actors: [h.id, p.id, ...seen.map((q) => q.id)],
    data: {
      ...{ name: h['name'] as string, goods: `${got} ${itemName(ctx, s.kind)}` },
      ...{ where: camp['where'] as string, outlaw: p['name'] as string, tie: tieOf(h, p) },
      secret: secretOf(camp),
      seen: seen.length
        ? ` ${seen[0]!['name'] as string} sees it, and ${h['name'] as string} has helped an outlaw.`
        : '',
    },
  });
  camp['food'] = (camp['food'] as number) + got;
  camp['helped'] = world.tick;
  if (seen.length) charge(ctx, h, 'helped', { caught: line, deed: line }, seen, { count: got });
}
