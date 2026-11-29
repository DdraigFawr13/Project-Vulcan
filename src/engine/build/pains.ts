// Growing pains (6D Slice 5, V-255): the works the strains bring (strains.ts), looked at hourly,
// each once a day: another well, lamp posts, cesspits; part B, stepping stones and bridges on busy
// fords, and the wider gap once thatch stands beside thatch.
import { TICKS_PER_DAY } from '../core/index.ts';
import type { Spot } from '../paths/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { planCesspits } from './cesspits.ts';
import { finishFords, planFords } from './fords.ts';
import { planLampPosts } from './lampposts.ts';
import { dropStrains } from './strains.ts';
import { checkThatchGap } from './thatchgap.ts';
import { planMoreWells } from './wellmore.ts';

export function planPains(ctx: SystemContext, green: Spot): void {
  if (ctx.world.tick % TICKS_PER_DAY === 0) dropStrains(ctx.world, ctx.content);
  planMoreWells(ctx, green);
  planLampPosts(ctx, green);
  planCesspits(ctx, green);
  finishFords(ctx);
  planFords(ctx);
  checkThatchGap(ctx);
}
