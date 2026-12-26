// What a metal's Stock plate is waiting on now, in one short line (Phase 4 review, Morgan). Worked
// out from the facts the engine already keeps: the ingots wanted, the ore and charcoal held, the
// shaft table, the clamp and the person at the smelter. Words only; no rule is decided here
// (GAME-02). Pure reads of the world.
import {
  haveOf,
  ingotWant,
  metalsOf,
  openVein,
  plateOf,
  shaftFor,
  stationOf,
  shaftsOf,
  stockOf,
  wantOf,
  type EngineContent,
  type WorldState,
} from '../engine/index.ts';

const nameOf = (content: EngineContent, kind: string): string =>
  (content.items.find((i) => i.id === kind)?.name ?? kind).toLowerCase();

/** The line under the silver and gold row (V-434 q4): what the miners are at on their way down. */
export function deepStatus(world: WorldState, content: EngineContent, good: string): string {
  if (wantOf(world, content, good) <= 0) return 'Nobody wants any';
  if (haveOf(world, content, good) >= wantOf(world, content, good)) return 'Enough in store';
  const metals = metalsOf(content).filter((m) => plateOf(content, m) === good);
  const to = content.features.find((f) => f.id === metals[0])!.vein!.level;
  const shaft = shaftsOf(world).find((s) => s['to'] === to && s['state'] !== 'sent');
  if (!shaft) return 'Waiting on a mine to sink deeper';
  if (shaft['state'] === 'planned') return `The deepest mine is to go down to level ${to}`;
  if (shaft['state'] === 'sinking') return `Miners are sinking the mine to level ${to}`;
  const open = metals.some((m) => openVein(world, content, m));
  return open ? 'Miners are digging it' : `Miners are searching level ${to}`;
}

/** The line under `metal`'s ingot plate (a recipe id: copper, tin, iron or bronze). */
export function metalStatus(world: WorldState, content: EngineContent, metal: string): string {
  const r = content.metal.recipes.find((x) => x.id === metal);
  if (!r) return '';
  const people = world.entities['person'] ?? [];
  if (people.some((p) => p['job'] === 'smelt' && p['make'] === metal && p['status'] === 'alive'))
    return 'Smelting now';
  if (ingotWant(world, content, metal) <= 0) {
    const level = stockOf(world, r.makes)?.['level'];
    const count = content.work.stock
      .find((s) => s.good === r.makes)
      ?.levels.find((l) => l.id === level)?.count;
    return count ? 'Enough in store' : 'Nobody wants any';
  }
  const fuel = content.metal.clamp.item;
  const short = r.inputs.find((i) => i.kind !== fuel && haveOf(world, content, i.kind) < i.count);
  if (short) {
    const ore = content.features.find((f) => f.kind === 'vein' && f.yields === short.kind);
    if (!ore) return `Waiting on ${nameOf(content, short.kind)}`;
    const shaft = shaftFor(world, ore.id);
    if (!shaft) return `No shaft yet: no ${ore.id} seam found`;
    if (shaft['state'] === 'planned') return `A shaft to ${ore.id} is planned`;
    if (shaft['state'] === 'sinking') return `Miners are sinking a shaft to ${ore.id}`;
    return `Miners are digging for ${ore.id} ore`;
  }
  const smelter = stationOf(world, 'smelter');
  if (!smelter || smelter['state'] !== 'built') return 'Waiting on a smelter';
  const burn = r.inputs.find((i) => i.kind === fuel)?.count ?? 0;
  if (haveOf(world, content, fuel) < burn) {
    const clamp = stationOf(world, 'clamp');
    if (clamp?.['state'] === 'lit') return 'Waiting on charcoal: the clamp is burning';
    if (people.some((p) => p['job'] === 'charcoal'))
      return 'Waiting on charcoal: the clamp is stacked';
    return clamp ? 'Waiting on charcoal: none burning' : 'Waiting on charcoal: no clamp';
  }
  return 'Ready to smelt';
}
