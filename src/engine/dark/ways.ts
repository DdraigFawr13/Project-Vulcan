// Where the Strange ways law starts (6E Slice 4, V-262 default): at its custom (Welcome), unless
// the founders' people are wary of magic (cultures.json `magic`), when the band keeps a Watch on
// strange folk from the first hour (law `decree`, citing the first arrival). Looked at once.
import { alive } from '../entity/index.ts';
import { decree, lawRow } from '../law/index.ts';
import type { SystemContext } from '../sim/index.ts';

export const STRANGE_WAYS = 'strange-ways';

/** Once, on the valley's first hour: Watch for a wary people. */
export function foundingWays(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  if (state['ways'] || lawRow(world, STRANGE_WAYS)) return;
  const band = alive(world).sort((a, b) => a.id - b.id);
  if (!band.length) return;
  state['ways'] = 1;
  const count = new Map<string, number>();
  for (const p of band)
    count.set(p['culture'] as string, (count.get(p['culture'] as string) ?? 0) + 1);
  const most = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const magic = content.cultures.find((c) => c.id === most)?.magic;
  if (magic === 'wary') decree(ctx, STRANGE_WAYS, 'watch', band[0]!['arrived'] as number);
}
