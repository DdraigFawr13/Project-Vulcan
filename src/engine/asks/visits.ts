// The second visit (Phase 8P Slice 4, V-399). Some weeks after a village's ask is settled someone
// comes again. Helped, it helps back if the valley is short of food or someone is sick, else it
// brings its gift (`gifts`, by its kind). Refused in real need, one or two of its grown-ups come to
// the gate with nothing, never a child alone, and are judged at the green as any stranger (band
// come.ts). Refused something small, it passes by with a cold word. Each line cites the ask's.
import { askSpot } from '../build/index.ts';
import type { EntityRow, HelpDef } from '../core/index.ts';
import { come, edgeSpot, nameFrom, roadClear, roadHeld } from '../band/index.ts';
import { alive } from '../entity/index.ts';
import { foodDays, layItem } from '../goods/index.ts';
import { boutOf } from '../health/index.ts';
import { neighboursOf, type Neighbour } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { passShut } from '../weather/index.ts';

/** Each hour: the second visits whose day has come, once the pass is open. */
export function visitsDue(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const row of world.entities['regard'] ?? []) {
    if (!row['owes'] || world.tick < (row['comes'] as number) || passShut(world)) continue;
    const n = neighboursOf(world.seed, content).find((x) => x.name === row['place']);
    if (n && roadHeld(world, n.dir)) continue;
    if (row['how'] === 'done') comesBack(ctx, row, n);
    else if (!row['why']) coldWord(ctx, row);
    // One group at a time, days apart: they wait for the road to be clear.
    else if (!roadClear(world, content) || (n && !edgeSpot(world, content, n.dir))) continue;
    else if (n) setsOut(ctx, row, n);
    row['owes'] = 0;
  }
}

/** The help the valley needs now, with the line that says so (an illness that shows). */
function needNow(ctx: SystemContext): { help: HelpDef; line: number } | undefined {
  const { world, content } = ctx;
  const v = content.asks.visit;
  const living = alive(world);
  if (foodDays(world, content, living.length).days < v.food.days) return { help: v.food, line: 0 };
  const ill = living.map((p) => boutOf(world, p.id)).find((r) => r?.['state'] === 'sick');
  return ill && { help: v.sick, line: ill['line'] as number };
}

/** A helped village comes back with help for a need, else with its gift, laid at the barn. */
function comesBack(ctx: SystemContext, row: EntityRow, n: Neighbour | undefined): void {
  const { world, content } = ctx;
  const need = needNow(ctx);
  const { gifts } = content.asks;
  const goods = need?.help ?? gifts[n?.kind ?? ''] ?? gifts['else']!;
  const rng = ctx.rng();
  const names = content.cultures.find((c) => c.id === n?.culture)?.names;
  const name = names ? nameFrom(rng, names, rng.pick(['f', 'm'])) : 'Someone';
  const item = content.items.find((d) => d.id === goods.kind)?.name ?? goods.kind;
  const place = row['place'] as string;
  const causes = [row['owes'] as number, need?.line ?? 0].filter((l) => l > 0);
  const made = need
    ? ctx.emit('neighbour.helped', {
        causes,
        data: {
          ...{ name, place, what: need.help.what, heard: need.help.heard },
          gave: row['what'] as string,
        },
      })
    : ctx.emit('ask.gift', { causes, data: { name, place, what: `${goods.count} ${item}` } });
  const at = askSpot(world, content);
  layItem(world, { kind: goods.kind, count: goods.count, ...at, made });
}

/** A village refused something small passes by. */
function coldWord(ctx: SystemContext, row: EntityRow): void {
  const data = { place: row['place'] as string, what: row['what'] as string };
  ctx.emit('neighbour.cold', { causes: [row['owes'] as number], data });
}

/** A village refused in need sends its trouble: one or two set out for the green. */
function setsOut(ctx: SystemContext, row: EntityRow, n: Neighbour): void {
  const data = { place: n.name, what: row['what'] as string };
  const by = ctx.emit('neighbour.setOut', { causes: [row['owes'] as number], data });
  const reason = { kind: row['why'] as string, line: '' };
  come(ctx, ctx.rng(), n, { reason, by, nothing: true });
}
