// The bell and the safe place as the screens show them (P8 Slice 3, V-378): the bell plate at the
// alert line's end, and the Militia law's "When the bell rings" block on the Laws page. A pure read
// of the defence system's state; every word is content (laws.json `words.bell`).
import { content } from '../content/index.ts';
import { alive, homeShelter, safeNamed, safePlaces, type WorldState } from '../engine/index.ts';
import type { BellView, RingView } from './protocol-law.ts';

export const fill = (t: string, vars: Record<string, string | number>): string =>
  t.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));

const stateOf = (world: WorldState): Readonly<Record<string, number>> =>
  world.systems['defence'] ?? {};

/** The bell plate: whether it rings, and the line that rang it. */
export function ringView(world: WorldState): RingView {
  const ring = stateOf(world)['ring'] ?? 0;
  return ring ? { ringing: true, why: ring } : { ringing: false };
}

/** The Militia law's block: the places to name, the one named (0 for homes) and what it holds. */
export function bellView(world: WorldState): BellView {
  const w = content.laws.words.bell;
  const state = stateOf(world);
  const places = safePlaces(world, content).map((s) => ({
    id: s.id,
    name: s.name,
    holds: s.holds,
  }));
  const named = safeNamed(world, content, state['safe'] ?? 0);
  const living = named
    ? alive(world).filter((p) => homeShelter(world, content, p)?.id === named.id).length
    : 0;
  const next = named && places.find((p) => p.id !== named.id);
  const note = named
    ? fill(w.holds, { place: named.name, holds: named.holds, living }) +
      w.near +
      (next ? fill(w.next, { place: named.name, next: next.name }) : '')
    : places.length
      ? ''
      : w.none;
  return {
    head: w.head,
    goes: w.goes,
    home: w.home,
    safe: named?.id ?? 0,
    places,
    note,
    child: w.child,
    ...(state['safeLine'] ? { why: state['safeLine'] } : {}),
  };
}
