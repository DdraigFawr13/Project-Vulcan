// A raising (P7 Slice 8 part 1, V-357 q3 and defaults): at most one a season (the act's `every`),
// never under the pyre law, and not while a child lives under the necromancer's roof or is within
// `near` tiles of the door (a raised dead never goes near a child); a grave gives up its dead once. A beast dead within `dark.dead.beast` days (a line of `beasts`)
// walks the lane by their home and guards it a season (`guard` days: herding reads the `raised`
// row as ground warded against beasts); else a grown-up's grave under `grave` days old (theirs
// first, never a cairn) gives up a worker, who does one night's labour at the necromancer's trade
// (`labour.hours` of its output, else of `labour.kind`) and lies down at dawn. It costs an
// overcast's rest and may take its toll (gift.json `cast`). Grown-ups awake within `near` tiles of
// the door see it: `dread`, and the sign (a `dark.sign`, so the tale spreads and the moot hears).
import { pronouns, TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { householdOf, housesOf, onGround } from '../build/index.ts';
import { addEntity, alive, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { freeTile, itemDef, layItem } from '../goods/index.ts';
import { homeHouse } from '../health/index.ts';
import { findEvent, recordOf } from '../log/index.ts';
import { addMemory, changeNeed, needOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';

interface Raised {
  kind: 'beast' | 'worker';
  of: number;
  what: string;
  does: string;
  cite: number;
  until: number;
  goods?: { kind: string; n: number };
}

const fill = (s: string, map: Record<string, string>): string =>
  Object.entries(map).reduce((t, [k, v]) => t.replaceAll(`{${k}}`, v), s);

/** A beast dead within `beast` days and not raised yet (the listener's `deadBeast` keys). */
function beastOf(ctx: SystemContext, p: EntityRow): Raised | undefined {
  const { world, content, state } = ctx;
  const d = content.callings.dark.dead;
  const line = state['deadBeast#'] ?? 0;
  const at = state['deadBeast@'] ?? -Infinity;
  if (!line || line === state['deadBeastUp'] || world.tick - at > d.beast * TICKS_PER_DAY)
    return undefined;
  const e = findEvent(world.log, line);
  const kind = String(e?.data['kind'] ?? e?.data['species'] ?? 'beast');
  const days = String(Math.floor((world.tick - at) / TICKS_PER_DAY));
  const their = pronouns(p).their;
  return {
    ...{ kind: 'beast', of: 0, cite: line, until: world.tick + d.guard * TICKS_PER_DAY },
    what: fill(d.words.beast, { kind, days }),
    does: fill(d.words.guards, { their }),
  };
}

/** A grown-up's grave under `grave` days old, not a cairn: the one they mourn first, else newest. */
function workerOf(ctx: SystemContext, row: EntityRow, p: EntityRow): Raised | undefined {
  const { world, content } = ctx;
  const d = content.callings.dark.dead;
  const used = new Set(
    (world.entities['raised'] ?? []).filter((r) => r['of']).map((r) => r['of'] as number),
  );
  const young = (g: EntityRow) =>
    world.tick - (recordOf(world, g['buried'] as number)?.tick ?? -Infinity) <
    d.grave * TICKS_PER_DAY;
  const graves = onGround(world)
    .filter((g) => g['state'] === 'filled' && !g['young'] && g['rite'] !== 'cairn' && young(g))
    .filter((g) => !used.has(g['person'] as number))
    .sort(
      (a, b) =>
        Number(b['person'] === row['about']) - Number(a['person'] === row['about']) ||
        (b['buried'] as number) - (a['buried'] as number),
    );
  const g = graves[0];
  const dead = g && personOf(world, g['person']);
  if (!g || !dead) return undefined;
  const goods = labourOf(ctx, p);
  const name = dead['name'] as string;
  const their = pronouns(dead).their;
  const job = content.jobs.find((j) => j.id === p['trade']);
  const what = itemDef(content, goods.kind)?.name ?? goods.kind;
  return {
    ...{ kind: 'worker', of: dead.id, cite: g['buried'] as number, goods },
    until: world.tick + TICKS_PER_DAY / 3,
    what: fill(d.words.worker, { dead: name, their }),
    does: fill(d.words.works, {
      ...{ dead: name, trade: (job?.name ?? 'labour').toLowerCase() },
      ...{ n: String(goods.n), goods: what },
    }),
  };
}

/** A night's labour at `p`'s trade: its first output, `labour.hours` of it; else `labour.kind`. */
function labourOf(ctx: SystemContext, p: EntityRow): { kind: string; n: number } {
  const { hours, kind } = ctx.content.callings.dark.dead.labour;
  const out = Object.entries(ctx.content.jobs.find((j) => j.id === p['trade'])?.outputs ?? {})[0];
  return out ? { kind: out[0], n: Math.max(1, Math.round(out[1] * hours)) } : { kind, n: hours };
}

/** The door tile of house `home` (its main row), or -1. */
const doorOf = (ctx: SystemContext, home: number): number =>
  (housesOf(ctx.world).find((h) => h.id === home)?.['door'] as number) ?? -1;

/** A child lives under `p`'s roof, or is within `near` tiles of the door. */
function childNear(ctx: SystemContext, p: EntityRow, door: number): boolean {
  const { world, content } = ctx;
  const W = world.map.width;
  const home = new Set(householdOf(world, p.id));
  const near = content.callings.dark.dead.near;
  return alive(world).some(
    (q) =>
      !grown(world, content, q) &&
      (home.has(q.id) ||
        Math.max(
          Math.abs((q['x'] as number) - (door % W)),
          Math.abs((q['y'] as number) - Math.floor(door / W)),
        ) <= near),
  );
}

/** One raising by `p` at `row`'s stage, if anything can be raised: whether it was. */
export function raise(ctx: SystemContext, row: EntityRow, p: EntityRow): boolean {
  const { world, content } = ctx;
  const home = homeHouse(world, content, p);
  const door = doorOf(ctx, home);
  if (door < 0 || childNear(ctx, p, door)) return false;
  const r = beastOf(ctx, p) ?? workerOf(ctx, row, p);
  if (!r) return false;
  const line = ctx.emit('rite.raised', {
    causes: [r.cite, row['line'] as number].filter((l) => l > 0),
    actors: [p.id, ...(r.of ? [r.of] : [])],
    data: { name: p['name'] as string, what: r.what, does: r.does },
  });
  if (r.kind === 'beast') ctx.state['deadBeastUp'] = r.cite;
  if (r.goods) lay(ctx, door, r.goods, line);
  const seen = witness(ctx, p, door, line);
  addEntity(world, 'raised', {
    ...{ kind: r.kind, of: r.of, what: r.what, by: p.id, home, until: r.until, line },
    ...{ seen, heard: 0 },
  });
  pay(ctx, p, line);
  return true;
}

/** The night's goods laid by the door under the raising's `line`, on the nearest free tiles. */
function lay(
  ctx: SystemContext,
  door: number,
  goods: { kind: string; n: number },
  line: number,
): void {
  const { world, content } = ctx;
  const W = world.map.width;
  const [dx, dy] = [door % W, Math.floor(door / W)];
  for (let r = 1; r <= 3; r++)
    for (let y = dy - r; y <= dy + r; y++)
      for (let x = dx - r; x <= dx + r; x++) {
        if (!freeTile(world, content, x, y)) continue;
        layItem(world, { kind: goods.kind, count: goods.n, x, y, z: 0, made: line });
        return;
      }
}

/** Grown-ups awake within `near` tiles of the door see it: dread, and one sign; how many saw. */
function witness(ctx: SystemContext, p: EntityRow, door: number, line: number): number {
  const { world, content } = ctx;
  const d = content.callings.dark.dead;
  const W = world.map.width;
  const [dx, dy] = [door % W, Math.floor(door / W)];
  const saw = alive(world).filter(
    (q) =>
      q.id !== p.id &&
      q['z'] === 0 &&
      q['doing'] !== 'sleep' &&
      grown(world, content, q) &&
      Math.max(Math.abs((q['x'] as number) - dx), Math.abs((q['y'] as number) - dy)) <= d.near,
  );
  if (!saw.length) return 0;
  for (const q of saw) addMemory(ctx, q.id, d.dread, line, p.id);
  ctx.emit('dark.sign', {
    causes: [line],
    actors: [p.id, ...saw.map((q) => q.id)],
    data: {
      ...{ name: p['name'] as string, path: d.path },
      seen: fill(d.words.seen, { their: pronouns(p).their }),
      names: saw.map((q) => q['name'] as string).join(', '),
    },
  });
  return saw.length;
}

/** An overcast's rest, and its toll at gift.json `cast.burn` in 100. */
function pay(ctx: SystemContext, p: EntityRow, line: number): void {
  const c = ctx.content.gift.cast;
  const rest = needOf(ctx.world, p.id, 'rest');
  if (rest) changeNeed(ctx.content, rest, -c.rest * c.over);
  if (ctx.rng().int(100) < c.burn) addMemory(ctx, p.id, c.toll, line);
}
