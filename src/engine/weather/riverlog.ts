// The river's recent days for the River sheet (6F Slice 8, V-306): each midnight's level is kept
// for `seasons.river.shown` days in the weather's state, five days to a number (10 bits each, cm
// capped at 1,023), so a save carries them. And how long a dry spell takes the river back under
// wading depth, by the same `keep` the level falls by. Reads only; changes no outcome.
import type { EngineContent } from '../core/index.ts';

const PER = 5;
const BITS = 10;
const CAP = (1 << BITS) - 1;
const keyOf = (k: number): string => `seen${k}`;

/** The levels kept, oldest first; days before the world began read 0. */
export function riverDays(
  content: EngineContent,
  state: Readonly<Record<string, number>> | undefined,
): number[] {
  const shown = content.seasons.river.shown;
  const out: number[] = [];
  for (let d = 0; d < shown; d += 1) {
    let packed = state?.[keyOf(Math.floor(d / PER))] ?? 0;
    for (let k = 0; k < d % PER; k += 1) packed = Math.floor(packed / (CAP + 1));
    out.push(packed % (CAP + 1));
  }
  return out;
}

/** Adds today's level at the end, dropping the oldest. */
export function keepLevel(content: EngineContent, state: Record<string, number>, cm: number): void {
  const days = [...riverDays(content, state).slice(1), Math.max(0, Math.min(CAP, cm))];
  for (let k = 0; k * PER < days.length; k += 1) {
    let packed = 0;
    for (let d = Math.min(days.length, (k + 1) * PER) - 1; d >= k * PER; d -= 1)
      packed = packed * (CAP + 1) + days[d]!;
    state[keyOf(k)] = packed;
  }
}

/** Dry days until a river `cm` up falls out of spate (under `spate` less `ease`), at most 99;
 * 0 when it is wadeable now. */
export function dryDaysToWade(content: EngineContent, cm: number, inSpate: boolean): number {
  const { keep, spate, ease } = content.seasons.river;
  const under = inSpate ? spate - ease : spate;
  let level = cm;
  let days = 0;
  while (level >= under && days < 99) {
    level = Math.floor((level * keep) / 10);
    days += 1;
  }
  return days;
}

/** Ones in the low `days` bits. */
export const bitsSet = (bits: number, days: number): number => {
  let n = 0;
  for (let k = 0; k < days; k += 1) n += (bits >> k) & 1;
  return n;
};
