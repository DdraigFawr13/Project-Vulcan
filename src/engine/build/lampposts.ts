// Lamp posts (6D Slice 5, V-255, mock-up q2): a walk in the dark off lit ground may end in a
// stumble (people stumble.ts, a row of the strain `dark` where it happened, `of` the walker). Once
// the stumbles of a season not by a lamp reach `dark`'s line, a lamp post is wanted: the first
// beside the hall's door, where the town walks after dark to the moot; then where most of those
// stumbles since the last post gather, within `strains.dark.near` tiles of one, at most `strains.dark.most` posts. Its
// line (`build.workWanted`) names the strain and the last who fell, citing their falls. A lamp
// burns a candle a night (lamp posts.ts).
import { TICKS_PER_DAY, type EntityRow } from '../core/index.ts';
import { raiseStock } from '../goods/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { furnitureOf } from './furniture.ts';
import { hallDoorstep } from './hall.ts';
import { farFrom, feltOf, openNear, planWork, strainDef, strainRows } from './strains.ts';

export const LAMP_POST = 'lamp-post';

const near = (a: EntityRow, b: EntityRow, n: number): boolean =>
  Math.max(
    Math.abs((a['x'] as number) - (b['x'] as number)),
    Math.abs((a['y'] as number) - (b['y'] as number)),
  ) <= n;

/** The stumble with the most others within `n` tiles of it (the earliest on a tie). */
function gathering(rows: readonly EntityRow[], n: number): EntityRow | undefined {
  let best: { row: EntityRow; k: number } | undefined;
  for (const r of rows) {
    const k = rows.filter((o) => near(r, o, n)).reduce((t, o) => t + (o['n'] as number), 0);
    if (!best || k > best.k) best = { row: r, k };
  }
  return best?.row;
}

/** Hourly, once a day: a lamp post where the dark has tripped people up. */
export function planLampPosts(ctx: SystemContext, green: Spot): void {
  const { world, content, state } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  if (state['lampDay'] === day + 1) return;
  state['lampDay'] = day + 1;
  const dial = content.town.strains.dark;
  const posts = furnitureOf(world).filter((f) => f['kind'] === LAMP_POST);
  if (posts.some((f) => f['state'] === 'plan') || posts.length >= dial.most) return;
  // Falls since the last post was planned, away from every post's light.
  const since = state['lampSince'] as number;
  const rows = strainRows(world, content, 'dark').filter(
    (r) =>
      (r['day'] as number) > since &&
      farFrom(posts, r['x'] as number, r['y'] as number) > dial.light,
  );
  const def = strainDef(content, 'dark');
  const falls = rows.reduce((t, r) => t + (r['n'] as number), 0);
  if (falls < def.line) return;
  const door = posts.length ? undefined : hallDoorstep(world);
  const spot = door ?? gathering(rows, dial.near);
  if (!spot) return;
  const c = { x: spot['x'] as number, y: spot['y'] as number };
  const at = openNear(
    ctx,
    c,
    door ? 2 : dial.near,
    green,
    (x, y) => farFrom(posts, x, y) > dial.light,
  );
  if (!at) return;
  const last = rows.at(-1)!;
  const who = (world.entities['person'] ?? []).find((p) => p.id === last['of'])?.['name'] ?? '';
  const words = {
    where: door ? 'by the hall door' : `where ${who as string} fell`,
    why: feltOf(content, 'dark', { n: falls, who: who as string }),
    strain: def.name,
  };
  const line = planWork(
    ctx,
    LAMP_POST,
    at,
    words,
    rows.slice(-3).map((r) => r['line'] as number),
  );
  state['lampSince'] = day;
  const kind = content.buildings.furniture.kinds.find((k) => k.id === LAMP_POST)!;
  raiseStock(ctx, kind.material ?? content.buildings.furniture.material, kind.name, line);
}
