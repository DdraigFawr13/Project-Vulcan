// A stone bridge (6F Slice 3 part 2, V-287's defaults): a wooden bridge that has stood
// `living.stone.years`, once someone whose trade is `living.stone.trade` lives in the valley, wants
// stone spans on the same tiles (`build.stoneWanted`, citing the bridge laid and naming the
// mason). The wooden spans stay underfoot until each stone span is laid over them, as stepping
// stones do under a wooden bridge (fords.ts). Builders lay them under the Roads row; when every
// span stands, fords.ts says it is laid. No mason, no stone: the wooden bridge stays, unless a
// stone-bridge big work stands finished (6U Slice 7), which wants the bridges older than it.
import { TICKS_PER_DAY, WATER, type EntityRow, type WorldState } from '../core/index.ts';
import { addEntity, removeEntity } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { BRIDGE, fordsOf, layParts, STONE_BRIDGE } from './fords.ts';
import { plansOf } from './plans.ts';

/** The first living person of the stone trade, if any. */
function masonOf(world: WorldState, trade: string): EntityRow | undefined {
  return (world.entities['person'] ?? []).find(
    (p) => p['status'] === 'alive' && p['trade'] === trade,
  );
}

/** Each built wooden bridge is dated the first day it is seen; dates of bridges gone go. */
function ageBridges(ctx: SystemContext, wood: readonly EntityRow[]): void {
  const { world, state } = ctx;
  for (const f of wood) state[`bridgeAge${f.id}`] ??= world.tick;
  const ids = new Set(wood.map((f) => `bridgeAge${f.id}`));
  for (const k of Object.keys(state)) if (k.startsWith('bridgeAge') && !ids.has(k)) delete state[k];
}

/** The big works whose answer is a stone bridge (6U Slice 7, V-288 q5; rows read as data):
 * `done` the finished one, `busy` whether one is chosen or building. */
function bridgeWorks(ctx: SystemContext): { done: EntityRow | undefined; busy: boolean } {
  const kinds = new Set(
    ctx.content.works.kinds.filter((k) => k.answer.kind === 'bridge').map((k) => k.id),
  );
  const rows = (ctx.world.entities['bigwork'] ?? []).filter((b) => kinds.has(b['kind'] as string));
  return {
    done: rows.find((b) => b['state'] === 'done'),
    busy: rows.some((b) => b['state'] === 'chosen' || b['state'] === 'building'),
  };
}

/** Hourly, once a day: the oldest wooden bridge that has stood its years wants stone while a
 * mason lives here and no other ford work waits. While a stone-bridge big work is chosen or
 * building the mason leaves the bridge to it; finished, it wants at once every wooden bridge that
 * stood before it was finished, mason or none. */
export function planStoneBridge(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const day = Math.floor(world.tick / TICKS_PER_DAY);
  if (state['stoneDay'] === day + 1) return;
  state['stoneDay'] = day + 1;
  const fords = fordsOf(world);
  const wood = fords.filter((f) => f['state'] === 'built' && f['kind'] === BRIDGE);
  ageBridges(ctx, wood);
  const { done, busy } = bridgeWorks(ctx);
  if (busy || fords.some((f) => f['state'] === 'plan')) return;
  const dial = content.seasons.living.stone;
  const mason = masonOf(world, dial.trade);
  const { daysPerMonth, monthsPerYear } = content.calendar;
  const year = daysPerMonth * monthsPerYear * TICKS_PER_DAY;
  const age = (f: EntityRow): number => state[`bridgeAge${f.id}`]!;
  const before = done && wood.find((f) => age(f) <= (done['at'] as number));
  if (before) return wantStone(ctx, before, undefined, done);
  const old = wood.find((f) => world.tick - age(f) >= dial.years * year);
  if (mason && old) wantStone(ctx, old, mason);
}

/** Who sets bridge `old` in stone, in words: the mason, else the big work's builders. */
function byWords(ctx: SystemContext, mason?: EntityRow, work?: EntityRow) {
  const dial = ctx.content.seasons.living.stone;
  if (work) return { years: 'long', name: `${work['name'] as string}'s builders` };
  return {
    years: dial.years === 1 ? 'a year' : `${dial.years} years`,
    name: `${mason!['name'] as string} the mason`,
  };
}

/** Wooden bridge `old` comes up from the plans and stone spans are planned on its tiles. */
function wantStone(ctx: SystemContext, old: EntityRow, mason?: EntityRow, work?: EntityRow): void {
  const { world } = ctx;
  const tiles = old['tiles'] as number[];
  const w = world.map.width;
  const at = new Set(tiles);
  for (const p of plansOf(world).filter(
    (p) => p['part'] === BRIDGE && at.has((p['y'] as number) * w + (p['x'] as number)),
  ))
    removeEntity(world, 'plan', p.id);
  removeEntity(world, 'ford', old.id);
  const line = ctx.emit('build.stoneWanted', {
    causes: [old['laid'] as number, work?.['ended'] as number].filter((l) => l > 0),
    actors: mason ? [mason.id] : [],
    data: {
      water: WATER[world.map.water[tiles[0]!] ?? 0] || 'water',
      ...byWords(ctx, mason, work),
      tiles: tiles.length === 1 ? 'one span' : `${tiles.length} spans`,
    },
  });
  const walks = old['walks'] as number;
  addEntity(world, 'ford', {
    tiles: [...tiles],
    kind: STONE_BRIDGE,
    walks,
    state: 'plan',
    line,
    laid: 0,
  });
  layParts(ctx, STONE_BRIDGE, tiles, line);
}
