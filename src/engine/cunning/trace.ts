// Curses traced back (P7 Slice 6 part 4, V-343 q5 and defaults). Three ways: the buyer boasts of
// it at the tavern (cunning.json `curse.boast` per cent an evening they drink there, checked
// hourly); the moot names the witch (a Strange ways hearing or an accusation of her since the
// curse, checked daily); or a ward against witchcraft turns it aside (bargain.ts: that line is the
// tracing). Traced, the buyer is charged for the moot under the Punishment law (defy `charge`,
// act `cursed`), seen by those who heard; the witch's gift counts as a spell seen outside her
// house, which the Strange ways law hears at the next moot (dark `gifted.ts`); she holds
// `curse-traced` (her path's turning point); the cursed one and their grown kin hold
// `kin-cursed` about both (bad blood: colony `moot.badBlood`).
import { TICKS_PER_DAY, today, type EntityRow } from '../core/index.ts';
import { charge } from '../defy/index.ts';
import { alive, kinOf, personOf, tableOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { inTavern, tavernName } from '../inn/index.ts';
import { linesAfter } from '../log/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';

type How = 'boast' | 'moot' | 'ward';

const open = (ctx: SystemContext): EntityRow[] =>
  (ctx.world.entities['curse'] ?? []).filter((r) => !r['traced']);

/** Curse `r` is traced `how` at line `cause` (the ward's own line), heard by `saw`. */
export function traced(
  ctx: SystemContext,
  r: EntityRow,
  how: How,
  cause: number,
  saw: readonly EntityRow[],
): void {
  const { world, content } = ctx;
  const [w, buyer, target] = (['witch', 'buyer', 'target'] as const).map((k) =>
    personOf(world, r[k]),
  );
  if (!w || !buyer || !target) return;
  const names = { name: w['name'] as string, other: target['name'] as string };
  const words = content.cunning.curse.how[how]
    .replace('{buyer}', buyer['name'] as string)
    .replace('{name}', names.name)
    .replace('{tavern}', tavernName(world));
  const line =
    how === 'ward'
      ? cause
      : ctx.emit('cunning.traced', {
          causes: [cause, r['line'] as number].filter((l) => l > 0),
          actors: [w.id, target.id, buyer.id],
          data: { ...names, buyer: buyer['name'] as string, fee: r['fee'] as string, how: words },
        });
  Object.assign(r, { traced: line, how });
  charge(ctx, buyer, 'cursed', { caught: line, deed: r['line'] as number }, saw, {
    victim: target.id,
  });
  const g = tableOf(world, 'gift').find((x) => x['person'] === w.id);
  if (g && line > ((g['outsideLine'] as number) ?? 0)) g['outsideLine'] = line;
  addMemory(ctx, w.id, 'curse-traced', line, target.id);
  const wronged = alive(world).filter(
    (x) =>
      (x.id === target.id || kinOf(world, x, target.id)) &&
      grown(world, content, x) &&
      x.id !== w.id &&
      x.id !== buyer.id,
  );
  for (const x of wronged)
    for (const about of [buyer.id, w.id]) addMemory(ctx, x.id, 'kin-cursed', line, about);
}

/** Hourly: a buyer drinking at the tavern tonight may boast of a curse not yet traced. */
export function boastHour(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  for (const r of open(ctx)) {
    const buyer = personOf(world, r['buyer']);
    if (buyer?.['status'] !== 'alive' || !inTavern(world, buyer)) continue;
    const night = tableOf(world, 'night').find((n) => n['person'] === buyer.id);
    if (!night || night['day'] !== today(world) || !((night['cups'] as number) > 0)) continue;
    if (!((night['line'] as number) > 0)) continue;
    const key = `boast#${r.id}`;
    if (state[key] === today(world)) continue;
    state[key] = today(world);
    if (ctx.rng().int(100) >= content.cunning.curse.boast) continue;
    const saw = alive(world).filter((x) => x.id !== buyer.id && inTavern(world, x));
    traced(ctx, r, 'boast', night['line'] as number, saw);
  }
}

/** Daily: a witch heard or accused at a moot since her curse has it traced. */
export function mootTrace(ctx: SystemContext): void {
  const { world } = ctx;
  if (world.tick % TICKS_PER_DAY !== 0) return;
  for (const r of open(ctx)) {
    const named = linesAfter(world.log, r['line'] as number).find(
      (e) =>
        (e.type === 'dark.gifted' || e.type === 'dark.accused') &&
        e.actors.includes(r['witch'] as number),
    );
    if (!named) continue;
    const came = alive(world).filter((x) => grown(world, ctx.content, x) && x.id !== r['buyer']);
    traced(ctx, r, 'moot', named.id, came);
  }
}
