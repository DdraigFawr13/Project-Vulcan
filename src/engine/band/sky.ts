// Weather lore (6F Slice 2 part 2, V-283 q4): at dawn (`storms.lore.hour`) the colony's best
// sky-reader looks at the sky. Reading comes with age, farming and years lived in this valley:
// right `lore.base` per cent of the time at first, up to `lore.most`. When a gale or thunder is
// due (it breaks at the storm hour, weather `sky.ts`) they warn of it as often as they are
// right; under a storm sky that comes to nothing (weather `dark`) they warn as often as wrong. A warning only reorders the morning's
// work: farmers put reaping a ripe field a step higher (`stormFirst`) and herders keep the flock
// folded (herding `herd.ts`). People state `skyWarn` (the line) and `skyDay` (its day + 1).
import {
  streamFor,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  yearNow,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { findEvent } from '../log/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { stormDue, warningToday } from '../weather/index.ts';
import { levelOf } from './priority.ts';
import { skillOf } from './spots.ts';

const YEAR = (content: EngineContent): number =>
  content.calendar.daysPerMonth * content.calendar.monthsPerYear * TICKS_PER_DAY;

/** Per cent of the time `p` reads tomorrow's storm right. */
export function skyOf(world: WorldState, content: EngineContent, p: EntityRow): number {
  const lore = content.seasons.storms.lore;
  const age = yearNow(world, content) - (p['born'] as number);
  const skill = content.jobs.find((j) => j.id === content.work.farm.job)?.skill ?? '';
  const id = p['arrived'] as number;
  // No arrival line yet (a row being made): every year of their life; a line long gone: since
  // the colony began.
  const line = id > 0 ? (findEvent(world.log, id) ?? findEvent(world.stubs, id)) : undefined;
  const came = id > 0 ? (line?.tick ?? 0) : undefined;
  const years = came === undefined ? age : Math.floor((world.tick - came) / YEAR(content));
  const decades = Math.max(0, Math.floor((age - 20) / 10));
  const sum = lore.base + lore.decade * decades + lore.level * skillOf(world, p, skill);
  return Math.min(lore.most, sum + lore.year * years);
}

/** The grown-up on the surface who reads the sky best (the lowest id on a tie), if any. */
function readerOf(world: WorldState, content: EngineContent): EntityRow | undefined {
  let best: EntityRow | undefined;
  let top = -1;
  for (const p of world.entities['person'] ?? []) {
    if (p['status'] !== 'alive' || p['z'] !== 0) continue;
    const race = content.races.find((r) => r.id === p['race']);
    if (race && yearNow(world, content) - (p['born'] as number) < race.maturityYears) continue;
    const reads = skyOf(world, content, p);
    if (reads > top) [best, top] = [p, reads];
  }
  return best;
}

/** At dawn: the best reader looks at the sky and, rightly or not, may warn of a storm today. */
export function readSky(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const lore = content.seasons.storms.lore;
  if (world.tick % TICKS_PER_DAY !== lore.hour * TICKS_PER_HOUR) return;
  const p = readerOf(world, content);
  if (!p) return;
  const rng = streamFor(world, 'storms');
  const due = stormDue(world);
  const reads = skyOf(world, content, p);
  const w = world.systems['weather'];
  if (!due && !w?.['dark']) return;
  if (!rng.chance((due ? reads : 100 - reads) / 100)) return;
  const what = w?.['galeDue'] ? 'a gale' : 'a thunderstorm';
  state['skyWarn'] = ctx.emit('weather.warning', {
    causes: [w?.['spell'] ?? 0].filter((l) => l > 0),
    actors: [p.id],
    data: { name: p['name'] as string, what: due ? what : 'a storm', reads },
  });
  state['skyDay'] = Math.floor(world.tick / TICKS_PER_DAY) + 1;
}

/** Whether a sky warning stands now: given today, until the storm hour's minute (people run
 * before weather, so the flock is still folded as it breaks). */
export function warnedNow(world: WorldState, content: EngineContent): boolean {
  return (
    !!warningToday(world) &&
    world.tick % TICKS_PER_DAY <= content.seasons.storms.hour * TICKS_PER_HOUR
  );
}

/** The Work sheet's kinds with farming a step higher while a warning stands and a field is ripe. */
export function stormFirst(ctx: SystemContext, p: EntityRow, jobs: string[]): string[] {
  const { world, content } = ctx;
  const farm = content.work.farm.job;
  if (!jobs.includes(farm) || !warnedNow(world, content)) return jobs;
  if (!(world.entities['field'] ?? []).some((f) => f['state'] === 'ripe')) return jobs;
  const level = levelOf(world, content, p.id, farm) - 1;
  const at = jobs.findIndex((j) => levelOf(world, content, p.id, j) >= level);
  const rest = jobs.filter((j) => j !== farm);
  return [...rest.slice(0, at), farm, ...rest.slice(at)];
}
