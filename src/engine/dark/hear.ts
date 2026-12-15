// What the dark system hears in the ledger beyond its own lines (6E Slice 1 part B, V-253): a
// grown-up who stood by while a friend was set upon (the coward's opening, form q2 C), and a
// slanderer's lie told to the one it is about (caught in a lie, a turning point).
import { type SimEvent } from '../core/index.ts';
import { talkersOf } from '../colony/index.ts';
import { far, personOf, tableOf } from '../entity/index.ts';
import { findEvent } from '../log/index.ts';
import { grown } from '../family/index.ts';
import { addMemory, seenBy } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { defOf, openPaths } from './tables.ts';

/** Tiles from the one set upon within which a friend could have stepped in. */
const NEAR = 2;

/** A brawl: the nearest grown friend of the one set upon who saw it and did not step in. */
function stoodBy(ctx: SystemContext, e: SimEvent): void {
  const { world, content } = ctx;
  const hit = personOf(world, e.actors[1] ?? 0);
  if (!hit || hit['status'] !== 'alive' || !grown(world, content, hit)) return;
  const friends = new Set(talkersOf(world, content, hit));
  const by = seenBy(world, content, hit, e.actors)
    .filter((q) => friends.has(q.id) && grown(world, content, q) && far(hit, q) <= NEAR)
    .sort((a, b) => far(hit, a) - far(hit, b) || a.id - b.id)[0];
  if (by) addMemory(ctx, by.id, ctx.content.wild.folk.memories.ran, e.id, hit.id);
}

/** A tale told to the one a slanderer's grudge is against: if it is the slanderer's lie, they
 * are caught in it, and the one lied about remembers who (an avenger's wrong, 6E balance). */
function toldThem(ctx: SystemContext, e: SimEvent): void {
  const { world, content } = ctx;
  const { caught, about } = content.callings.dark.lied;
  const listener = e.actors[1] ?? 0;
  const rows = openPaths(world).filter(
    (r) => r['about'] === listener && defOf(ctx.content, r).stages.some((s) => s.lies),
  );
  if (!rows.length) return;
  const heard = tableOf(world, 'tale').find((t) => t['line'] === e.id);
  const story = heard && tableOf(world, 'story').find((s) => s.id === heard['story']);
  if (!story || story['tale'] !== 'slander' || story['about'] !== listener) return;
  // Only the one who made it up is caught out, whoever retold it.
  const liar = findEvent(world.log, story['event'] as number)?.actors[1];
  for (const row of rows.filter((r) => r['person'] === liar)) {
    addMemory(ctx, row['person'] as number, caught, e.id, listener);
  }
  addMemory(ctx, listener, about, e.id, liar ?? 0);
}

/** One new line. */
export function hear(ctx: SystemContext, e: SimEvent): void {
  if (ctx.content.colony.turning.blows.includes(e.type)) stoodBy(ctx, e);
  else if (e.type === 'tale.told') toldThem(ctx, e);
}
