// What the gift tells the hedge-witch's coming and going (P7 Slice 2, V-330 q1; engine asks
// `witch.ts` brings her). A reason for her to come: word of an untaught Gifted's sign that someone
// saw (her school is theirs), else the green within `near` tiles (a morning's walk) of a surface
// aura spot (the spot's school). A valley with neither never sees her. She carries her own gift,
// taught, every spell within her power. At her season's end she settles (if the band welcomes
// her) only while a pupil of her school is unfinished or the spot is near.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { greenOf } from '../build/index.ts';
import { addEntity, personOf } from '../entity/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { spotNear } from './roll.ts';
import { canTeach, FRESH, giftOf, isGifted, spellsWithin } from './tables.ts';

/** Why a hedge-witch would come: her school, the line that sent word, and the words. */
export interface WitchWhy {
  school: string;
  cite: number;
  why: string;
}

/** The surface aura spot within a morning's walk of the green, if any. */
function spotByGreen(world: WorldState, content: EngineContent) {
  const g = greenOf(world);
  return spotNear(
    content,
    world.map.auraSpots.filter((s) => s.z === 0),
    g.x,
    g.y,
  );
}

/** A reason for a hedge-witch to come now, if the valley has one. */
export function witchReason(world: WorldState, content: EngineContent): WitchWhy | undefined {
  const w = content.gift.words;
  const told = (world.entities['gift'] ?? [])
    .filter((g) => !g['taught'] && g['signLine'] && isGifted(content, g['tier'] as string))
    .filter((g) => personOf(world, g['person'] as number)?.['status'] === 'alive')
    .sort((a, b) => (b['signLine'] as number) - (a['signLine'] as number))[0];
  if (told) {
    const name = personOf(world, told['person'] as number)!['name'] as string;
    const why = (w['heard'] ?? '').replace('{name}', name);
    return { school: told['school'] as string, cite: told['signLine'] as number, why };
  }
  const spot = spotByGreen(world, content);
  if (!spot) return undefined;
  const site = content.gift.sites[spot.site] ?? spot.site;
  const why = (w['spotWitch'] ?? '').replace('{site}', site);
  return { school: spot.school, cite: world.begunEvent, why };
}

/** Gives hedge-witch `p` her gift: taught, every spell within her power. */
export function giveWitchGift(
  ctx: SystemContext,
  p: EntityRow,
  gift: { tier: string; school: string; power: number },
  line: number,
): void {
  const spells = spellsWithin(ctx.content, gift.school, gift.power).map((a) => a.id);
  addEntity(ctx.world, 'gift', {
    ...{ person: p.id, ...gift, why: '', line },
    ...FRESH,
    ...{ taught: line, spells: spells.join('|'), last: line },
  });
}

/** Whom hedge-witch `p` taught a spell since line `since`. */
export function witchPupils(world: WorldState, p: EntityRow, since: number): EntityRow[] {
  return (world.entities['gift'] ?? [])
    .filter((g) => g['by'] === p.id && (g['last'] as number) > since)
    .map((g) => personOf(world, g['person'] as number))
    .filter((q): q is EntityRow => !!q && q.id !== p.id);
}

/** The living Gifted of the valley hedge-witch `p` could teach, newest sign first (P7 balance,
 * V-369: their household keeps her when the colony leaves her ask unanswered). */
export function witchPupilFor(
  world: WorldState,
  content: EngineContent,
  p: EntityRow,
): EntityRow | undefined {
  const mine = giftOf(world, p.id);
  const g = (world.entities['gift'] ?? [])
    .filter((x) => x['person'] !== p.id && isGifted(content, x['tier'] as string))
    .filter((x) => personOf(world, x['person'] as number)?.['status'] === 'alive')
    .filter((x) => canTeach({ content }, mine, x))
    .sort((a, b) => ((b['signLine'] as number) || 0) - ((a['signLine'] as number) || 0))[0];
  return g && personOf(world, g['person'] as number);
}

/** Whether hedge-witch `p` would stay: a pupil she can still teach, or a spot near. */
export function witchKeeps(world: WorldState, content: EngineContent, p: EntityRow): boolean {
  const mine = giftOf(world, p.id);
  const unfinished = (world.entities['gift'] ?? []).some(
    (g) =>
      g['person'] !== p.id &&
      personOf(world, g['person'] as number)?.['status'] === 'alive' &&
      canTeach({ content }, mine, g),
  );
  return unfinished || !!spotByGreen(world, content);
}
