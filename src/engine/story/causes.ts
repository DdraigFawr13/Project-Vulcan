// What makes each threat kind possible now (V-380: a kind is drawn only if its cause stands).
import { TICKS_PER_DAY, type EngineContent, type WorldState } from '../core/index.ts';
import { breachNow, densOf, wallsOrdered, wayDown } from '../below/index.ts';
import { bedsOf } from '../build/index.ts';
import { tableOf } from '../entity/index.ts';
import { hostileOf } from '../region/index.ts';

/** A dry spell with thatch standing and no snow lying on it (fire, V-383). */
function dryNow(world: WorldState, content: EngineContent) {
  const w = world.systems['weather'];
  const thatch = tableOf(world, 'house').some(
    (h) =>
      h['state'] === 'built' &&
      h['roof'] === 'thatch' &&
      !world.map.snowLie[(h['y'] as number) * world.map.width + (h['x'] as number)],
  );
  if (!thatch || (w?.['dryRun'] ?? 0) < content.blaze.dry) return [];
  return [{ neighbour: '', kind: 'dry', line: '', settled: w?.['spell'] ?? 0 }];
}

/** A house with more sleepers than places, or water drunk foul lately (outbreak, V-383; the
 * outbreak system's `foul` and `foulLine`, read as data). */
function crowdNow(world: WorldState, content: EngineContent) {
  const out = tableOf(world, 'house')
    .filter((h) => !h['of'] && h['state'] === 'built')
    .filter((h) => {
      const { sleepers, room } = bedsOf(world, content, h);
      return sleepers > room;
    })
    .map((h) => ({ neighbour: '', kind: 'crowd', line: '', settled: h['line'] as number }));
  const { foul = 0, foulLine = 0 } = world.systems['outbreak'] ?? {};
  if (foul && world.tick - foul < content.outbreak.drunk * TICKS_PER_DAY)
    out.push({ neighbour: '', kind: 'foul', line: '', settled: foulLine });
  return out;
}

/** Opened caves with something in them and a way up (breach, V-434): none while one breach is under
 * way or the miners are to wall them up. */
function cavesNow(world: WorldState, content: EngineContent) {
  if (breachNow(world) || wallsOrdered(world)) return [];
  return densOf(world)
    .filter((d) => d['state'] === 'quiet' && wayDown({ world, content }, d))
    .map((d) => ({ neighbour: '', kind: 'cave', line: '', settled: d['line'] as number }));
}

/** A kind's cause standing now (V-380 "a kind is chosen only if its cause stands"), else none. */
export function causeOf(world: WorldState, content: EngineContent, cause: string) {
  if (cause === 'dry') return dryNow(world, content);
  if (cause === 'crowd') return crowdNow(world, content);
  if (cause === 'cave') return cavesNow(world, content);
  const settled = (tableOf(world, 'colony')[0]?.['settled'] as number) ?? 0;
  if (!settled) return [];
  // A neighbour broken or forbidden by the lord raids no more for a while (raid `raidBar`, V-381).
  const bars = tableOf(world, 'raidBar').filter((b) => (b['until'] as number) > world.tick);
  const hostile = hostileOf(world.seed, content).map((h) => ({ ...h, settled }));
  // A village refused in need often enough (the asks' `regard` rows, read as data, V-399).
  const { raid, raided } = content.asks.visit;
  const refused = tableOf(world, 'regard')
    .filter((r) => (r['refused'] as number) >= raid)
    .map((r) => {
      const neighbour = r['place'] as string;
      const line = raided
        .replace('{place}', neighbour)
        .replace('{count}', String(r['refused'] as number));
      return { neighbour, kind: 'refused', line, settled: r['refusal'] as number };
    });
  return [...hostile, ...refused].filter((h) => !bars.some((b) => b['neighbour'] === h.neighbour));
}
