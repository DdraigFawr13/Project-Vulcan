// The fight as the map shows it (P8 Slice 3 part 4, V-378 q1): a pure read for the worker, never a
// lever. A foe is a raider coming in (Slice 5) or a predator away from its den (flee.ts) within `look.near` tiles of someone of
// the valley on the surface who stands, answers a cry, is fallen on or musters at the bell: those
// are the fight. Those running to shelter from a foe or at the bell (`flee`, `shelter`) show their
// way. The blood a fight drew lies where it was fought for `look.blood` days.
import {
  cheb,
  TICKS_PER_DAY,
  type EngineContent,
  type EntityRow,
  type WorldState,
} from '../core/index.ts';
import { people, spotOf } from '../band/index.ts';
import { fightsOf } from './blows.ts';
import { foesIn } from './raidfoes.ts';
import { awayFromDen } from './flee.ts';
import { heldBack } from './rounds.ts';

/** Those in a fight now: the foes, those who face them and those who run. */
export interface FightScene {
  foes: EntityRow[];
  stand: EntityRow[];
  run: EntityRow[];
  /** Every other raider, beast from below, walker or dragon among us, faced by nobody. */
  about: EntityRow[];
  /** Those who came to it but would not strike. */
  aside: EntityRow[];
}

const FACING = new Set(['stand', 'answer', 'held', 'muster']);
const RUNNING = new Set(['flee', 'shelter']);

/** The fight on the surface now, or undefined when there is none and nobody runs. */
export function fightScene(world: WorldState, content: EngineContent): FightScene | undefined {
  const near = content.fight.defence.look.near;
  const up = people(world).filter((p) => p['status'] === 'alive' && p['z'] === 0);
  const facing = up.filter((p) => FACING.has(p['doing'] as string));
  const abroad = foesIn(world);
  const foes = [...awayFromDen(world, content), ...abroad].filter((a) =>
    facing.some((p) => cheb(spotOf(p), spotOf(a)) <= near),
  );
  const by = facing.filter((p) => foes.some((a) => cheb(spotOf(p), spotOf(a)) <= near));
  const back = new Set(by.length ? heldBack(world) : []);
  const run = up.filter(
    (p) => RUNNING.has(p['doing'] as string) && ((p['path'] as number[] | undefined)?.length ?? 0),
  );
  if (!foes.length && !run.length && !abroad.length) return undefined;
  return {
    ...{ foes, run, stand: by.filter((p) => !back.has(p.id)) },
    about: abroad.filter((a) => !foes.includes(a)),
    aside: by.filter((p) => back.has(p.id)),
  };
}

/** The fights that drew blood within the last `look.blood` days, oldest first. */
export function bloodOf(world: WorldState, content: EngineContent): EntityRow[] {
  const since = world.tick - content.fight.defence.look.blood * TICKS_PER_DAY;
  return fightsOf(world).filter(
    (f) => ((f['blood'] as number) || 0) > 0 && (f['to'] as number) > since,
  );
}
