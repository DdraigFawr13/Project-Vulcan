// The shaft table and what the colony wants of each metal (V-086, V-087).
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import type { Schemas } from '../entity/index.ts';
import { haveOf, ingotWant, wantOf } from '../goods/index.ts';

export const MINE_TABLES: Schemas = {
  /** `to`: the level of the vein; `state`: one of `SHAFT_STATES`; `depth`: the deepest level sunk
   * so far (0 at first); `sentBack`: 1 for the plan that replaced one sent back, which cannot be
   * sent back again; `line`: the line that planned it; `why`: its reason in words, kept for the
   * tile page after the line's day is sealed. */
  shaft: {
    x: 'int',
    y: 'int',
    metal: 'text',
    to: 'count',
    state: 'text',
    depth: 'count',
    sentBack: 'count',
    line: 'event',
    why: 'text',
  },
  /** A shaft that is an adit (6F Slice 6, V-295 q1): driven in at a deep face and down by
   * stairs, with no ladder. */
  adit: { shaft: 'entity' },
};

/** Whether shaft `id` is an adit. */
export const isAdit = (world: WorldState, id: number): boolean =>
  (world.entities['adit'] ?? []).some((a) => a['shaft'] === id);

/** Planned, sinking, done (sunk to the vein), sent (plan sent back) or spent (done, but no way to
 * a vein opened from it). */
export const SHAFT_STATES = ['planned', 'sinking', 'done', 'sent', 'spent'] as const;

/** The states of a shaft that is no longer live: its place is kept clear of the next plan. */
export const GONE: readonly string[] = ['sent', 'spent'];

export const shaftsOf = (world: WorldState): EntityRow[] => world.entities['shaft'] ?? [];

/** The shaft being or to be sunk or dug from for a metal, if any (one sent back or spent does
 * not count). */
export const shaftFor = (world: WorldState, metal: string): EntityRow | undefined =>
  shaftsOf(world).find((s) => s['metal'] === metal && !GONE.includes(s['state'] as string));

/** The Stock plate a metal is mined for: its ingot's, or the one its vein names (silver and gold
 * share a row for their ore, V-434 q4). */
export const plateOf = (content: EngineContent, metal: string): string =>
  content.features.find((f) => f.id === metal)?.vein?.plate ?? `${metal}-ingot`;

/** The metals that can be mined: veins (feature ids) with a Stock plate. Silver and gold come first:
 * their row starts at None, so someone asked for them, and worn tools want copper without end. */
export const metalsOf = (content: EngineContent): readonly string[] =>
  [...content.features]
    .sort((a, b) => Number(!!b.vein?.plate) - Number(!!a.vein?.plate))
    .filter(
      (f) => f.kind === 'vein' && content.work.stock.some((s) => s.good === plateOf(content, f.id)),
    )
    .map((f) => f.id);

/** Whether a metal lies too deep to show in any rock face: it is dug down to, never prospected. */
export const isDeep = (content: EngineContent, metal: string): boolean =>
  !!content.features.find((f) => f.id === metal)?.vein?.plate;

/** The ore item of a metal. */
export const oreOf = (content: EngineContent, metal: string): string =>
  content.features.find((f) => f.id === metal)?.yields ?? `${metal}-ore`;

/** Ore or salt a valley lean keeps the miners digging for (the lean system's state `dig:<vein>`,
 * read as data), else 0. */
export const leanDig = (world: WorldState, vein: string): number =>
  world.systems['lean']?.[`dig:${vein}`] ?? 0;

/** Ore still to find for a metal: the ingots wanted (goods, plates and alloys) times the ore its
 * smelting recipe takes an ingot (metal.json), less the ore held anywhere. 0 when not wanted.
 * `kept` shares the ingots' wants between a run of metals. */
export function oreShort(
  world: WorldState,
  content: EngineContent,
  metal: string,
  kept?: Map<string, number>,
): number {
  // Silver and gold are wanted as ore, on one row together.
  if (isDeep(content, metal)) {
    const plate = plateOf(content, metal);
    return Math.max(0, wantOf(world, content, plate) - haveOf(world, content, plate));
  }
  const ore = oreOf(content, metal);
  const r = content.metal.recipes.find((x) => x.id === metal);
  const per = r ? (r.inputs.find((i) => i.kind === ore)?.count ?? 0) / r.out : 0;
  // An ore lean keeps the miners digging beyond the smiths' want (6U Slice 4, V-279).
  const want = Math.ceil(ingotWant(world, content, metal, kept) * per) + leanDig(world, metal);
  return Math.max(0, want - haveOf(world, content, ore));
}

/** A content sentence with its `{slot}`s filled from `data` (a slot with no datum stays). */
export const fill = (template: string, data: Readonly<Record<string, string | number>>): string =>
  template.replace(/\{(\w+)\}/g, (slot, key: string) => String(data[key] ?? slot));
