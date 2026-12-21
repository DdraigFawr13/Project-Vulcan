// Rain on what lies out (P8 Slice 1, V-375 q1). Each midnight, on a wet day (the weather's flag,
// drawn just before), the `keep.wet.kinds` lying in the open or on the home store's pile get wet:
// `wet` on the stack is the dry days still needed (`keep.wet.days`); each dry day takes one off.
// While wet, cloth (`keep.wet.cloth`) loses `keep.wet.loss` a day (in millionths, carried on the
// stack's `rot` as food's spoiling is), counted for the week's `keep.wetRotted` line; wet wood
// burns `keep.wet.burn` per cent of its minutes (crafts `tend.ts`, `wetMinutes`). One
// `keep.wetted` line a wet day that wet a dry stack, citing the weather's spell. Drying wind
// (gift `everyday.ts`) dries one pile at once (`dryPile`). Walled stores, houses and below ground
// keep the rain off.
import { itemName, list, type EngineContent, type EntityRow } from '../core/index.ts';
import { itemsOf, takeFrom } from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { floorsOf, placeOf } from './spoil.ts';

const MILLION = 1_000_000;

/** The keep system's state: `wetLine`, and the week's cloth lost per kind (`rotted:<kind>`). */
const stateOf = (ctx: SystemContext) => (ctx.world.systems['keep'] ??= {});

/** Whether the rain reaches a stack lying where it lies (the open or the home store's pile). */
function outOfDoors(ctx: SystemContext, i: EntityRow, floors: ReadonlySet<number>): boolean {
  if (i['holder'] || (i['x'] as number) < 0 || i['z'] !== 0) return false;
  const place = placeOf(ctx.world, i, floors);
  return place === 'open' || place === 'store';
}

/** Wet cloth's day: whole units lost, the rest carried on `rot`. */
function rotCloth(ctx: SystemContext, i: EntityRow): void {
  const loss = ctx.content.work.keep.wet.loss;
  const owed = Math.round((i['count'] as number) * loss * MILLION) + (i['rot'] as number);
  const whole = Math.floor(owed / MILLION);
  i['rot'] = owed - whole * MILLION;
  if (!whole) return;
  const kind = i['kind'] as string;
  const lost = takeFrom(ctx.world, i, whole);
  const st = stateOf(ctx);
  st[`rotted:${kind}`] = (st[`rotted:${kind}`] ?? 0) + lost;
}

/** One midnight's rain and drying over every stack of a kind that wets. */
export function wetDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  const w = content.work.keep.wet;
  const kinds = new Set(w.kinds);
  const rain = !!world.systems['weather']?.['wet'];
  const floors = floorsOf(world, content);
  const wetted = new Set<string>();
  for (const i of [...itemsOf(world)]) {
    if (!kinds.has(i['kind'] as string)) continue;
    if (rain && outOfDoors(ctx, i, floors)) {
      if (!i['wet']) wetted.add(i['kind'] as string);
      i['wet'] = w.days;
    } else if (!rain && (i['wet'] as number) > 0) i['wet'] = (i['wet'] as number) - 1;
    if (i['wet'] && w.cloth.includes(i['kind'] as string)) rotCloth(ctx, i);
  }
  if (!wetted.size) return;
  const what = list([...wetted].map((k) => itemName(content, k)));
  stateOf(ctx)['wetLine'] = ctx.emit('keep.wetted', {
    causes: [world.systems['weather']?.['spell'] ?? 0].filter((l) => l > 0),
    data: { what },
  });
}

/** The week's cloth rotted in the wet: one line, then the counts start again. */
export function sayWetWeek(ctx: SystemContext): void {
  const st = stateOf(ctx);
  const rows = Object.keys(st).filter((k) => k.startsWith('rotted:') && st[k]! > 0);
  if (!rows.length) return;
  const count = rows.reduce((n, k) => n + st[k]!, 0);
  const what = list(rows.map((k) => `${st[k]} ${itemName(ctx.content, k.slice(7))}`));
  ctx.emit('keep.wetRotted', {
    causes: [st['wetLine'] ?? 0].filter((l) => l > 0),
    data: { count, what },
  });
  for (const k of rows) delete st[k];
}

/** Minutes a fuel of `minutes` gives when the stack it came from is wet (crafts `tend.ts`). */
export const wetMinutes = (content: EngineContent, minutes: number, wet: number): number =>
  wet > 0 ? Math.floor((minutes * content.work.keep.wet.burn) / 100) : minutes;

/** Wet stacks lying out, nearest `from` first (drying wind, gift `everyday.ts`). */
export function wetPiles(ctx: SystemContext, from: { x: number; y: number }): EntityRow[] {
  const d = (i: EntityRow) =>
    Math.max(Math.abs((i['x'] as number) - from.x), Math.abs((i['y'] as number) - from.y));
  return itemsOf(ctx.world)
    .filter((i) => (i['wet'] as number) > 0 && !i['holder'] && (i['x'] as number) >= 0)
    .sort((a, b) => d(a) - d(b) || a.id - b.id);
}

/** Drying wind: the stack is dry at once (its rot carried on is kept). */
export function dryPile(i: EntityRow): void {
  i['wet'] = 0;
}

/** The line the rain wetted things on, 0 for none yet. */
export const wetLineOf = (ctx: SystemContext): number => stateOf(ctx)['wetLine'] ?? 0;
