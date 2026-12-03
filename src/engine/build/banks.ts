// Flood banks (6F Slice 3, V-287 q3): on a flood day, a home with water standing in it or a field
// under water wants an earth bank along the riverside tiles of the water that reached it (at most
// `seasons.living.bank.most`), `bank.over` cm higher than this flood (`build.bankWanted`, citing the
// flood and the home's line). Its parts (`bank-earth`, clay) are built under the Roads row like a
// ford's (lanes.ts `planRank`); when all stand, `build.bankLaid`. Weather reads the `bank` rows as
// data: a built bank holds the water off below its height (corridor.ts `underWater`). A flood that
// tops it stands on its tiles: the bank breaks (`build.bankBroke`), its parts are plans again and
// it is raised to this flood's height plus `over`.
import { WATER, type EntityRow, type WorldState } from '../core/index.ts';
import { addEntity, type Schemas } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { fieldsOf } from './fields.ts';
import { named } from './floodhomes.ts';
import { layParts } from './fords.ts';
import { housesOf, rectOf } from './site.ts';
import { fallPlan, planAt, plansOf } from './plans.ts';

export const BANK = 'bank-earth';

export const BANK_TABLES: Schemas = {
  /** A flood bank: its tiles, the cm over the river's banks it holds to, `state` `plan`, `built`
   * or `broken` (plans again), the line that wanted it and the line it was laid. */
  bank: { tiles: 'ints', height: 'int', state: 'text', line: 'event', laid: 'event' },
};

export const banksOf = (world: WorldState): EntityRow[] => world.entities['bank'] ?? [];

const RUNNING = new Set([WATER.indexOf('river'), WATER.indexOf('lake')]);

const sides = (w: number, i: number): number[] =>
  [i % w > 0 ? i - 1 : -1, i % w < w - 1 ? i + 1 : -1, i - w, i + w].filter((j) => j >= 0);

/** The riverside tiles of the standing water joined to tile `from`, nearest first, free to build. */
function bankTiles(ctx: SystemContext, from: number): number[] {
  const { world, content } = ctx;
  const map = world.map;
  const n = map.width * map.height;
  const seen = new Set([from]);
  const out: number[] = [];
  const most = content.seasons.living.bank.most;
  const banked = new Set(banksOf(world).flatMap((b) => b['tiles'] as number[]));
  for (let q = [from], k = 0; k < q.length && out.length < most; k += 1) {
    const i = q[k]!;
    // Water that a bank already answers wants no other.
    if (banked.has(i)) return [];
    const near = sides(map.width, i).filter((j) => j < n);
    if (near.some((j) => RUNNING.has(map.water[j]!))) {
      const free = !map.built[i] && !planAt(world, i % map.width, Math.floor(i / map.width));
      if (free && content.terrain.kinds[map.tiles[i]!]?.buildable) out.push(i);
    }
    for (const j of near)
      if (!seen.has(j) && (map.wet[j] || banked.has(j)) && !map.water[j]) {
        seen.add(j);
        q.push(j);
      }
  }
  return out;
}

/** What the flood reached today: homes with water in them and fields under water, with a wet
 * tile of each and the line to cite. */
function reached(
  ctx: SystemContext,
  flood: number,
): { tile: number; what: string; line: number }[] {
  const { world } = ctx;
  const map = world.map;
  const out: { tile: number; what: string; line: number }[] = [];
  for (const row of world.entities['flooded'] ?? []) {
    const h = housesOf(world).find((x) => x.id === row['house']);
    if (!h) continue;
    const r = rectOf(h);
    const tiles = Array.from(
      { length: r.w * r.h },
      (_, k) => (r.y + Math.floor(k / r.w)) * map.width + r.x + (k % r.w),
    );
    const wet = tiles.find((i) => map.wet[i]);
    if (wet !== undefined)
      out.push({ tile: wet, what: named(ctx, h), line: row['line'] as number });
  }
  for (const f of fieldsOf(world).filter((x) => x['state'] !== 'sent')) {
    const wet = (f['tiles'] as number[]).find((i) => map.wet[i]);
    if (wet !== undefined) out.push({ tile: wet, what: 'a field', line: flood });
  }
  return out;
}

/** Each flood day: a bank wanted for each home or field the water reached that no bank holds. */
export function wantBanks(ctx: SystemContext): void {
  const { world, content } = ctx;
  const w = world.systems['weather'];
  if (!w?.['flooding']) return;
  const flood = w['floodLine']!;
  const height = w['peak']! - content.seasons.river.bank + content.seasons.living.bank.over;
  // A bank not yet standing is raised with a flood still rising.
  for (const b of banksOf(world))
    if (b['state'] !== 'built') b['height'] = Math.max(b['height'] as number, height);
  for (const r of reached(ctx, flood)) {
    const tiles = bankTiles(ctx, r.tile);
    if (!tiles.length) continue;
    const line = ctx.emit('build.bankWanted', {
      causes: [flood, r.line].filter((l, k, a) => l > 0 && a.indexOf(l) === k),
      data: { tiles: tiles.length, water: 'river', what: r.what },
    });
    addEntity(world, 'bank', { tiles, height, state: 'plan', line, laid: 0 });
    layParts(ctx, BANK, tiles, line);
  }
}

/** How far the river stands over its banks today (cm; 0 or less when it does not). */
const above = (ctx: SystemContext): number =>
  (ctx.world.systems['weather']?.['river'] ?? 0) - ctx.content.seasons.river.bank;

/** Each day: a bank whose parts all stand is laid; a built bank the river stands over broke. */
export function tendBanks(ctx: SystemContext): void {
  const { world, content } = ctx;
  const map = world.map;
  const part = content.buildings.parts.findIndex((p) => p.id === BANK) + 1;
  const w = world.systems['weather'];
  for (const b of banksOf(world)) {
    const tiles = b['tiles'] as number[];
    if (b['state'] !== 'built' && tiles.every((i) => map.built[i] === part)) {
      b['state'] = 'built';
      const height = b['height'] as number;
      b['laid'] = ctx.emit('build.bankLaid', {
        causes: [b['line'] as number],
        data: {
          water: 'river',
          tiles: tiles.length,
          height: `${Math.floor(height / 100)}.${Math.floor((height % 100) / 10)}`,
        },
      });
    } else if (b['state'] === 'built' && w?.['flooding'] && above(ctx) > (b['height'] as number)) {
      const line = ctx.emit('build.bankBroke', {
        causes: [w['floodLine']!, b['laid'] as number].filter((l) => l > 0),
        data: { water: 'river' },
      });
      const at = new Set(tiles);
      for (const p of [...plansOf(world)])
        if (p['part'] === BANK && at.has((p['y'] as number) * map.width + (p['x'] as number)))
          fallPlan(ctx, p, line);
      const raised = w['peak']! - content.seasons.river.bank + content.seasons.living.bank.over;
      Object.assign(b, { state: 'broken', line, height: Math.max(b['height'] as number, raised) });
    }
  }
}
