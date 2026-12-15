// Small word helpers the 6U Slice 8 views share: a day in words, the tick a line was written, and a
// content sentence with its slots filled.
import { recordOf, type WorldState } from '../engine/index.ts';
import { clockView } from './views.ts';

/** "Day 1 of Mistmonth, Year 2", from a tick. */
export function dayOf(tick: number): string {
  const c = clockView(tick);
  return `Day ${c.day} of ${c.monthName}, Year ${c.year}`;
}

/** The tick a line was written, if the world still knows it. */
export const tickOf = (world: WorldState, id: number): number | undefined =>
  id ? recordOf(world, id)?.tick : undefined;

/** `words` with each `{slot}` from `data`; undefined when a slot has no value (an older line). */
export function filled(words: string, data: Record<string, unknown>): string | undefined {
  let gap = false;
  const out = words.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = data[k];
    if (v === undefined || v === '') gap = true;
    return String(v ?? '');
  });
  return gap ? undefined : out;
}

/** `text` with each `{slot}` from `vars`, '' for a slot it lacks (6E Slice 8's views). */
export const fillWords = (text: string, vars: Readonly<Record<string, string | number>>): string =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
