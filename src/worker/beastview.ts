// What came up from below, as the page shows it (P8 Slice 7, V-434): drawn with the wild animals
// while on the surface, and the page a tap on one opens. Pure reads of the world and content.
import { content } from '../content/index.ts';
import {
  beastDef,
  beastWords,
  breachNow,
  cavebeastsOf,
  denOf,
  entityOf,
  recordOf,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import type { LedgerLine } from './protocol.ts';
import type { AnimalPage, AnimalView } from './protocol-wild.ts';

/** Which way a beast, or one of the walking dead, faces: along its next step. */
export function facingOf(world: WorldState, b: EntityRow): 'e' | 'w' {
  const next = (b['path'] as number[]).find((n) => n % world.map.width !== b['x']);
  return next !== undefined && next % world.map.width < (b['x'] as number) ? 'w' : 'e';
}

/** The beasts from below now on the surface. */
export function beastsView(world: WorldState): AnimalView[] {
  const breach = breachNow(world);
  if (!breach) return [];
  const kind = beastDef(content, denOf(world, breach)).id;
  return cavebeastsOf(world, breach)
    .filter((b) => b['z'] === 0 && b['state'] !== 'dead')
    .map((b) => ({
      ...{ id: b.id, kind, x: b['x'] as number, y: b['y'] as number },
      facing: facingOf(world, b),
      moving: (b['path'] as number[]).length > 0,
    }));
}

/** The page of beast `id`; undefined once it is gone. */
export function beastPage(
  world: WorldState,
  id: number,
  lineOf: (e: SimEvent | Stub) => LedgerLine,
): AnimalPage | undefined {
  const beast = entityOf(world, 'cavebeast', id);
  const breach = beast && breachNow(world);
  if (!breach) return undefined;
  const den = denOf(world, breach);
  const def = beastDef(content, den);
  const { words, row } = content.below;
  const goal = words[breach['goal'] as string]!;
  const order = row.settings.find(
    (s) => s.id === (world.systems['below']?.['wall'] ? 'wall' : 'open'),
  );
  const { who } = beastWords(def, den['left'] as number);
  const lines = [breach['fought'], breach['up'], breach['sign']]
    .map((n) => (n ? recordOf(world, n as number) : undefined))
    .filter((e) => !!e);
  return {
    id,
    title: def.one.replace(/^an? /, '').replace(/^./, (c) => c.toUpperCase()),
    who: `Up from a cave on level ${den['z'] as number}, by night`,
    rows: [
      ['How many', who!],
      [
        'Doing now',
        beast['state'] === 'off'
          ? 'Going back down into the dark'
          : `Hungry, and making for ${goal}`,
      ],
      ...(beast['hurt'] ? ([['Hurt', beast['hurt'] as string]] as [string, string][]) : []),
      [row.name, order!.name],
    ],
    lines: lines.slice(0, 2).map(lineOf),
  };
}
