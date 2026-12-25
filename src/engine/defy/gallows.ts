// The killing law's hard end (6E Slice 2, V-256 q4, q6): a killer sentenced to the gallows is
// hanged on the green only if `hear.killing.half` per cent of the grown-ups at the moot keep the
// law; else they are cast out instead, and the valley's standing falls (`refused`). Hanged (the
// line names who saw it done), their grown kin hold it against the one who caught them for life.
import { list, type EntityRow, type SentenceDef } from '../core/index.ts';
import { addCause } from '../colony/index.ts';
import { alive, kinOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { die } from '../health/index.ts';
import { lawlessFold } from '../log/index.ts';
import { raiseGibbet } from '../marks/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { castOut } from './hear.ts';
import { noteHeard } from './heard.ts';

/** Too few at the moot would see `p` hanged: cast out instead, and standing falls. */
export function refusedRope(
  ctx: SystemContext,
  p: EntityRow,
  [keep, refuse]: [EntityRow[], EntityRow[]],
  causes: number[],
  catcher: EntityRow | undefined,
): boolean {
  const k = ctx.content.defy.hear.killing;
  if (keep.length * 100 >= (keep.length + refuse.length) * k.half) return false;
  const name = p['name'] as string;
  const line = ctx.emit('defy.ropeRefused', {
    causes,
    actors: [p.id, ...refuse.map((q) => q.id)],
    data: {
      name,
      names: list(refuse.map((q) => q['name'] as string)),
      n: refuse.length,
      fold: lawlessFold(ctx.world),
    },
  });
  noteHeard(ctx, k.law, 'spared', line);
  const away = ctx.content.defy.punish['away'];
  castOut(ctx, p, [away?.kin, catcher], line, 'killed');
  addCause(ctx, 'rope', k.refused, k.refused.text.replace('{name}', name), [line]);
  return true;
}

/** Hanged at the moot's line `line`. */
export function hang(
  ctx: SystemContext,
  p: EntityRow,
  sentence: SentenceDef,
  catcher: EntityRow | undefined,
  line: number,
): void {
  const { world, content } = ctx;
  const kin = alive(world).filter(
    (q) => q.id !== catcher?.id && kinOf(world, q, p.id) && grown(world, content, q),
  );
  die(ctx, p, 'Hanged on the green.', [line]);
  // 6E Slice 7 (V-327 q3): the body hangs on a gibbet by the green a season.
  raiseGibbet(ctx, p, line);
  for (const q of sentence.kin && catcher ? kin : [])
    addMemory(ctx, q.id, sentence.kin!, line, catcher!.id);
}
