// What the strains stand at now (6D Slice 8, V-260, mock-up q1 and q2): for the Build sheet's Felt
// notes, each strain of town.json `strains` measured the way its work's planner measures it, at
// its worst place (the home that walks farthest to water, the busiest ford), over its days. A
// strain answered for good (the wider gap kept, the drain built) is left out. Pure reads.
import { ofKind } from '../entity/index.ts';
import type { EngineContent, WorldState } from '../core/index.ts';
import { CESSPIT } from './cesspits.ts';
import { DRAIN } from './drain.ts';
import { fordsNow } from './fords.ts';
import { piecesOf } from './furniture.ts';
import { householdOf } from './beds.ts';
import { whoseOf } from './homes.ts';
import { LAMP_POST } from './lampposts.ts';
import { farFrom, strainDef, strainRows, type StrainId } from './strains.ts';
import { thatchGap, thatchPairs } from './thatchgap.ts';
import { walksToWater } from './wellmore.ts';

/** One strain now: how much (`n`), its line, the words' fill-ins and the lines behind it. */
export interface Felt {
  id: StrainId;
  n: number;
  line: number;
  data: Record<string, string | number>;
  cites: number[];
}

type Measure = (world: WorldState, content: EngineContent) => Omit<Felt, 'id' | 'line'> | null;

const sum = (rows: readonly { [k: string]: unknown }[]): number =>
  rows.reduce((t, r) => t + (r['n'] as number), 0);
const lines = (rows: readonly { [k: string]: unknown }[]): number[] =>
  rows
    .map((r) => r['line'] as number)
    .filter((l) => l > 0)
    .slice(-3);

/** The day the well planner counts from: the last well's building (wellmore.ts). */
const wellSince = (world: WorldState): number =>
  (world.systems['build']?.['wellSince'] as number | undefined) ?? 0;

const MEASURES: Record<StrainId, Measure> = {
  walk: (world, content) => {
    const top = walksToWater(world, content, wellSince(world))[0];
    if (!top) return null;
    const whose = whoseOf(world, householdOf(world, top.home['owner'] as number));
    const built = (top.home['built'] as number) || (top.home['line'] as number);
    return { n: top.n, data: { whose }, cites: built ? [built] : [] };
  },
  queue: (world, content) => {
    const since = wellSince(world);
    const rows = strainRows(world, content, 'queue').filter((r) => (r['day'] as number) >= since);
    return { n: sum(rows), data: {}, cites: [] };
  },
  dark: (world, content) => {
    const posts = ofKind(world, 'furniture', LAMP_POST);
    const light = content.town.strains.dark.light;
    const rows = strainRows(world, content, 'dark').filter(
      (r) => farFrom(posts, r['x'] as number, r['y'] as number) > light,
    );
    return { n: sum(rows), data: {}, cites: lines(rows) };
  },
  slops: (world, content) => {
    const bouts = world.entities['ill'] ?? [];
    const shown = strainRows(world, content, 'slops').filter((r) =>
      bouts.some((b) => b.id === r['of'] && (b['line'] as number) > 0),
    );
    const cites = shown.map((r) => bouts.find((b) => b.id === r['of'])!['line'] as number);
    return { n: shown.length, data: {}, cites: cites.slice(-3) };
  },
  ford: (world, content) => {
    const f = fordsNow({ world, content }).ford;
    return f ? { n: f.walks, data: { water: f.water }, cites: [] } : null;
  },
  bridge: (world, content) => {
    const s = fordsNow({ world, content }).stones;
    return s ? { n: s.walks, data: { water: s.water }, cites: s.line ? [s.line] : [] } : null;
  },
  thatch: (world) => {
    if (thatchGap(world)) return null;
    const pairs = thatchPairs(world);
    const cites = pairs.flatMap((p) => p.map((h) => h['roofLine'] as number));
    return { n: pairs.length, data: {}, cites: cites.filter((l) => l > 0).slice(-3) };
  },
  pits: (world) => {
    if (ofKind(world, 'furniture', DRAIN).length > 0) return null;
    const pits = piecesOf(world, CESSPIT);
    return { n: pits.length, data: {}, cites: lines(pits.map((p) => ({ line: p['made'] }))) };
  },
  strays: (world, content) => {
    const rows = strainRows(world, content, 'strays');
    const most = new Map<number, number>();
    for (const r of rows)
      most.set(r['of'] as number, (most.get(r['of'] as number) ?? 0) + (r['n'] as number));
    const n = Math.max(0, ...most.values());
    return { n, data: {}, cites: lines(rows) };
  },
};

/** Every strain measured now, in content order; a strain answered for good is left out. */
export function feltNow(world: WorldState, content: EngineContent): Felt[] {
  const out: Felt[] = [];
  for (const def of content.town.strains.list) {
    const got = MEASURES[def.id](world, content);
    if (got) out.push({ id: def.id, line: strainDef(content, def.id).line, ...got });
  }
  return out;
}
