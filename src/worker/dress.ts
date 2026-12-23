// The colour of the dress each person goes by (8U Slice 8, docs/MAP_PEOPLE.md "The dress rule"): their
// own pick, unless someone who came before them has the same dress, hair style and hair colour; then
// the next colour that is free. Read from who ever came, so nobody's dress changes as others come,
// age, die or leave. Worked out for the page each time and never kept.
import type { EntityRow } from '../engine/index.ts';

const CLOTHS = [
  '#3f6d86',
  '#b0482c',
  '#6b7a3c',
  '#c08a34',
  '#7d5a86',
  '#3f7a6c',
  '#9c5a34',
  '#51628f',
  '#a8566a',
  '#77694f',
] as const;

/** The person's own pick of a list: the same id and slot always give the same one. */
export function ownPick<T>(id: number, slot: number, list: readonly T[]): T {
  let n = Math.imul(id * 7 + 13, 374761393) + Math.imul(slot * 31 + 5, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return list[((n ^ (n >>> 16)) >>> 0) % list.length]!;
}

/** Everyone's dress by id. `people` is every row there ever was, in id order: the order they came. */
export function dressesOf(people: readonly EntityRow[]): Map<number, string> {
  const worn = new Set<string>();
  const dresses = new Map<number, string>();
  for (const p of people) {
    const hair = [p['hair'], p['hairColour']].join();
    const own = CLOTHS.indexOf(ownPick(p.id, 1, CLOTHS));
    const turns = CLOTHS.map((_, i) => CLOTHS[(own + i) % CLOTHS.length]!);
    // When all ten are taken, theirs stays.
    const dress = turns.find((c) => !worn.has(`${c},${hair}`)) ?? turns[0]!;
    worn.add(`${dress},${hair}`);
    dresses.set(p.id, dress);
  }
  return dresses;
}
