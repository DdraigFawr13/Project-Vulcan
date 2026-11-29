// Where the camp goes (6E Slice 3, V-261 q2 A): the nearest wooded spot beyond everyday reach,
// `site.reach` tiles or more from the green (well out of its sight), with `site.trees` trees or
// logs within `site.near` tiles and water within `site.water`, on open ground nothing is built
// on (build `siteApart`). Nearest first, so a night's raid is a walk and not a journey.
import type { EngineContent, WorldState } from '../core/index.ts';
import { siteApart } from '../build/index.ts';

/** The camp's tile and its words ("wood north of the green"), or undefined if none fits. */
export const siteCamp = (
  world: WorldState,
  content: EngineContent,
): { x: number; y: number; where: string } | undefined =>
  siteApart(world, content, content.defy.outlaw.site);
