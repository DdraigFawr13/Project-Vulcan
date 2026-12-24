// The band under the map (8U Slice 3, docs/FIRELIT_CLOTH.md "Who needs you"): who needs the player
// and why in a word, and the order everyone stands in: those who need you, then whoever the player
// follows, then people in today's notable lines, then pins, then the latest news before today, then whoever has lived here longest.
// The page lays out as many as fit and counts the rest. A pure read of the world; what the feed
// remembers (who stood where, and since when) is the worker's and never in the save.
import { content } from '../content/index.ts';
import {
  isDown,
  moodOf,
  needOf,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
  type EntityRow,
  type SimEvent,
  type WorldState,
} from '../engine/index.ts';
import { illShows } from './illview.ts';
import type { HealthView } from './protocol-people.ts';
import { takenRow } from './takenview.ts';

/** In the colony and alive, in the valley or away from it on a trip. */
const living = (p: EntityRow): boolean => p['status'] === 'alive' || p['status'] === 'away';

/** The lowest lasting need under its line (food, rest, warmth or water, V-391), with whether it has
 * alerted; `told` asks only for those that have. */
export function lowestNeed(
  world: WorldState,
  p: EntityRow,
  told = false,
): { word: string; alert: boolean } | undefined {
  let worst: { value: number; word: string; alert: boolean } | undefined;
  for (const def of content.life.needs) {
    const row = def.lasting ? needOf(world, p.id, def.id) : undefined;
    if (!row?.['low'] || (told && !row['told'])) continue;
    const value = row['value'] as number;
    if (!worst || value < worst.value) worst = { value, word: def.lowWord, alert: !!row['told'] };
  }
  return worst && { word: worst.word, alert: worst.alert };
}

/** Why someone needs the player, in a word, or undefined: ill, down or bleeding (the red "+");
 * a lasting need that has alerted (V-391), the lowest first; or a Miserable mood. */
export function needsYou(
  world: WorldState,
  p: EntityRow,
  badge: HealthView['badge'],
): string | undefined {
  if (!living(p)) return undefined;
  if (badge === 'hurt') return illShows(world, p) ? 'Ill' : isDown(world, p.id) ? 'Down' : 'Hurt';
  const need = lowestNeed(world, p, true);
  if (need) return need.word;
  const { miserable } = content.life.alerts;
  return moodOf(world, p.id)?.['word'] === miserable ? miserable : undefined;
}

/** Everyone with a place in the band: the colony and its outlaws, its dead until buried, and the
 * taken; not strangers, who are on the map and open from there. */
const placed = (world: WorldState): EntityRow[] =>
  (world.entities['person'] ?? []).filter((p) => {
    const status = p['status'] as string;
    if (status === 'gone') return takenRow(world, p) !== undefined;
    return status !== 'stranger' && status !== 'buried';
  });

/** Everyone but those who need the player, best place first. */
function ranked(
  world: WorldState,
  people: readonly EntityRow[],
  notable: (e: SimEvent) => boolean,
  pins: readonly number[],
  followed: number | undefined,
): number[] {
  const here = new Set(people.map((p) => p.id));
  const today = Math.floor(world.tick / TICKS_PER_DAY) * TICKS_PER_DAY;
  const [now, before]: [number[], number[]] = [[], []];
  // Back through the ledger until everyone has a line.
  const unseen = new Set(here);
  for (let i = world.log.length - 1; i >= 0 && unseen.size; i -= 1) {
    const e = world.log[i]!;
    if (!e.actors.length || !notable(e)) continue;
    (e.tick >= today ? now : before).push(...e.actors);
    for (const id of e.actors) unseen.delete(id);
  }
  // Longest here first, by the line that brought them; the dead and the taken after the living.
  const away = (p: EntityRow) => +!living(p);
  const rest = [...people].sort(
    (a, b) =>
      away(a) - away(b) || (a['arrived'] as number) - (b['arrived'] as number) || a.id - b.id,
  );
  const first = followed === undefined ? [] : [followed];
  return [...new Set([...first, ...now, ...pins, ...before, ...rest.map((p) => p.id)])].filter(
    (id) => here.has(id),
  );
}

/** While nothing holds the places, the news is read again this often (ticks). */
const LOOK = 10;

const same = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === b.length && a.every((id, i) => id === b[i]);

/** The band's order, sent when it changes. Places hold for at least an hour of game time, so faces
 * do not flicker; only someone who needs the player, someone come or gone, or a pin moves them
 * sooner. */
export function bandFeed() {
  let order: number[] = [];
  /** The tick the places last changed, and the last look at the news. */
  let [since, looked] = [-Infinity, -Infinity];
  let pins: readonly number[] = [];
  let followed: number | undefined;
  let moved = true;
  let sent: readonly number[] | undefined;
  return {
    /** A world began or loaded. */
    reset(): void {
      [order, pins, followed, moved, sent] = [[], [], undefined, true, undefined];
      [since, looked] = [-Infinity, -Infinity];
    },
    /** The page's pins, newest first: a setting of this device, never a command. */
    pin(ids: readonly number[]): void {
      [pins, moved] = [ids, true];
    },
    /** Whom the page follows, a setting like the pins: first after those who need the player. */
    follow(id: number | undefined): void {
      [followed, moved] = [id, true];
    },
    next(
      world: WorldState,
      needy: ReadonlySet<number>,
      notable: (e: SimEvent) => boolean,
    ): number[] | undefined {
      const people = placed(world);
      const here = new Set(people.map((p) => p.id));
      const settled = !moved && (world.tick - since < TICKS_PER_HOUR || world.tick - looked < LOOK);
      if (!settled) looked = world.tick;
      // Within the hour the places stand; newcomers go to the end.
      const base = settled
        ? [...new Set([...order.filter((id) => here.has(id)), ...here])]
        : ranked(world, people, notable, pins, followed);
      // Those who need the player come first, each in the place they had among them.
      const had = [...new Set([...order, ...base])].filter((id) => needy.has(id) && here.has(id));
      const next = [...had, ...base.filter((id) => !needy.has(id))];
      if (!same(next, order)) [order, since] = [next, world.tick];
      moved = false;
      if (sent && same(sent, order)) return undefined;
      sent = order;
      return order;
    },
  };
}
