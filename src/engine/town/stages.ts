// The town's stages (6D Slice 1, V-244, V-245): Camp, Hamlet, Village, Market town, reached by
// what stands and who lives there (town.json `stages`). Each day the next stage's needs are
// looked at; once all are met the stage is reached with one line citing what met them, the
// latest first, and the hall keeps a feast as the Feasts law allows. A stage never builds: it
// opens wants (and falls back after a season short of one, fall.ts). At the street stage the Town ways law is set to its default unless someone set it
// already; at the High Street's stage the most walked road is planned wider.
import {
  builtHome,
  callTownFeast,
  greenOf,
  planHighStreet,
  roadsOf,
  tavernHouse,
  wellsOf,
  LANE_KIND,
  CART_YARD,
  SQUARE,
} from '../build/index.ts';
import type { EngineContent, EntityRow, StageNeedDef, WorldState } from '../core/index.ts';
import { alive } from '../entity/index.ts';
import { creedsOf, FEASTS, shrineOf } from '../faith/index.ts';
import { decree, lawRow, settingOf } from '../law/index.ts';
import { charterOf, marketOf } from '../lord/index.ts';
import { valleyOf } from '../region/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { ownNameOf } from './name.ts';

/** The stage a town has reached: its index in town.json `stages`, def and line (0 at the camp). */
export function stageOf(world: WorldState, content: EngineContent) {
  const state = world.systems['town'] ?? {};
  const index = state['stage'] ?? 0;
  return { index, ...content.town.stages[index]!, line: state['line'] ?? 0 };
}

/** The line that reached stage `index` (0 for the camp, or a stage not reached). */
export const reachedBy = (world: WorldState, index: number): number =>
  world.systems['town']?.[`r${index}`] ?? 0;

/** The place's own name (6D Slice 7) or the charter's, with the line that gave it, once it has
 * one; `own` when its folk chose it. */
export function townNamed(world: WorldState) {
  const own = ownNameOf(world);
  if (own) return { ...own, own: true };
  const charter = charterOf(world);
  return charter && { ...charter, own: false };
}

/** The place's name in a line: its own or the charter's, else the valley's. */
export function townName(world: WorldState, content: EngineContent): string {
  return townNamed(world)?.name ?? valleyOf(world.seed, content)?.valley.name ?? 'the valley';
}

const lineOf = (row: EntityRow | undefined, ...keys: string[]): number =>
  Math.max(0, ...keys.map((k) => (row?.[k] as number | undefined) ?? 0));

const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

const cheb = (w: number, i: number, x: number, y: number): number =>
  Math.max(Math.abs((i % w) - x), Math.abs(Math.floor(i / w) - y));

/** The line that met a need (the latest of those that did), or undefined while it is unmet. */
export function metBy(world: WorldState, need: StageNeedDef): number | undefined {
  const living = alive(world);
  const latest = (lines: number[]) => (lines.length ? Math.max(0, ...lines) : undefined);
  switch (need.kind) {
    case 'homes': {
      const homes = living.map((p) => builtHome(world, p.id));
      if (!living.length || homes.some((h) => !h)) return undefined;
      return latest(homes.map((h) => lineOf(h, 'moved', 'built')));
    }
    case 'living':
      if (living.length < (need.n ?? 1)) return undefined;
      return latest(living.map((p) => lineOf(p, 'arrived')));
    case 'well':
      return latest(wellsOf(world).map((w) => lineOf(w, 'made', 'line')));
    case 'shrineOrTavern': {
      const shrines = creedsOf(world)
        .map((c) => shrineOf(world, c))
        .filter((f) => f?.['state'] === 'built');
      const tavern = tavernHouse(world);
      const lines = shrines.map((f) => lineOf(f, 'made', 'line'));
      if (tavern?.['state'] === 'built') lines.push(lineOf(tavern, 'built'));
      return latest(lines);
    }
    case 'road': {
      const g = greenOf(world);
      const width = world.map.width;
      const near = roadsOf(world).filter(
        (r) =>
          r['state'] === 'built' &&
          ![LANE_KIND, SQUARE, CART_YARD].includes(r['kind'] as string) &&
          (r['tiles'] as number[]).some((i) => cheb(width, i, g.x, g.y) <= (need.n ?? 1)),
      );
      return latest(near.map((r) => lineOf(r, 'laid')));
    }
    case 'right':
      return marketOf(world) || undefined;
    default:
      return undefined;
  }
}

/** What the next stage still waits on, in words ("7 more people", "a well"); empty at the last. */
export function waitsOn(world: WorldState, content: EngineContent): string[] {
  const next = content.town.stages[stageOf(world, content).index + 1];
  if (!next) return [];
  const more = (n: number) => String(Math.max(0, n - alive(world).length));
  return next.needs
    .filter((n) => metBy(world, n) === undefined)
    .map((n) => n.wait.replace('{n}', more(n.n ?? 0)));
}

/** Daily: the next stage, once everything it needs is met. */
export function checkStage(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const now = stageOf(world, content);
  const next = content.town.stages[now.index + 1];
  if (!next) return;
  const met = next.needs.map((n) => ({ n, line: metBy(world, n) }));
  if (!met.length || met.some((m) => m.line === undefined)) return;
  const last = met.reduce((a, b) => ((b.line ?? 0) > (a.line ?? 0) ? b : a));
  const feasts = settingOf(world, content, FEASTS).feasts ?? 0;
  const line = ctx.emit('town.stage', {
    causes: [...new Set(met.map((m) => m.line!).filter((l) => l > 0))].sort((a, b) => b - a),
    data: {
      met: cap(last.n.met.replace('{n}', String(alive(world).length))),
      old: now.name,
      stage: next.name,
      valley: townName(world, content),
      feast: feasts > 0 ? content.town.feast.kept : content.town.feast.none,
    },
  });
  // `r<n>` keeps each stage's line, so the town page can say when it was reached (Slice 4).
  Object.assign(state, { stage: now.index + 1, line, [`r${now.index + 1}`]: line });
  // The naming stage's first moot from now names the town (name.ts).
  if (next.id === content.town.names.stage) state['since'] = world.tick;
  if (feasts > 0) callTownFeast(ctx, line);
  const law = content.town.law;
  if (next.id === law.from && !lawRow(world, law.id)) decree(ctx, law.id, law.setting, line);
}

/** Daily from the High Street's stage until it is planned: the most walked road made wider. */
export function checkHighStreet(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const at = content.town.stages.findIndex((s) => s.id === content.town.high.stage);
  if (state['high'] || at < 0 || stageOf(world, content).index < at) return;
  state['high'] = planHighStreet(ctx, state['line'] ?? 0, townName(world, content));
}
