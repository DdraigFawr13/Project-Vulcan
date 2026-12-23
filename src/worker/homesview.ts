// Who lives where (8U Slice 4, docs/FIRELIT_CLOTH.md "People"): each house people sleep in, in the
// order the houses were built, for the People page. A pure read of the world.
import { content } from '../content/index.ts';
import {
  hallName,
  mainOf,
  sleepsIn,
  TICKS_PER_HOUR,
  type EntityRow,
  type WorldState,
} from '../engine/index.ts';
import type { HomeView } from './protocol-people.ts';

const first = (p: EntityRow): string => (p['name'] as string).split(' ')[0]!;

/** "Ketvald's home", for whoever of its people has lived in the valley longest; the hall, the
 * sick-house and the tavern keep their own names. */
function nameOf(house: EntityRow, people: readonly EntityRow[]): string {
  if (house['hall']) return 'The hall';
  if (house['sick']) return 'The sick-house';
  const inn = hallName(house['inn']);
  return inn ? `The ${inn}` : `${first(people[0]!)}'s home`;
}

export function homesOf(world: WorldState): HomeView[] {
  const homes = new Map<EntityRow, EntityRow[]>();
  const living = (world.entities['person'] ?? [])
    .filter((p) => p['status'] === 'alive' || p['status'] === 'away')
    .sort((a, b) => (a['arrived'] as number) - (b['arrived'] as number) || a.id - b.id);
  for (const p of living) {
    const at = sleepsIn(world, content, p.id);
    if (!at) continue;
    const house = mainOf(world, at);
    homes.set(house, [...(homes.get(house) ?? []), p]);
  }
  // `built` is the line it was finished under, so the lines' order is the houses'.
  return [...homes]
    .sort(([a], [b]) => (a['built'] as number) - (b['built'] as number) || a.id - b.id)
    .map(([h, people]) => ({ id: h.id, name: nameOf(h, people), people: people.map((p) => p.id) }));
}

/** The homes, sent when they change: read again each hour of game time, and at once when someone
 * comes, goes or dies. */
export function homesFeed() {
  let [read, who, sent] = [-Infinity, '', ''];
  return {
    /** A world began or loaded. */
    reset(): void {
      [read, who, sent] = [-Infinity, '', ''];
    },
    next(world: WorldState): { homes: HomeView[] } | undefined {
      const now = (world.entities['person'] ?? []).map((p) => p['status']).join();
      if (now === who && world.tick - read < TICKS_PER_HOUR) return undefined;
      [read, who] = [world.tick, now];
      const homes = homesOf(world);
      const key = JSON.stringify(homes);
      if (key === sent) return undefined;
      sent = key;
      return { homes };
    },
  };
}
