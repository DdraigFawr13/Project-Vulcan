// The restless dead (P8 Slice 7 part 2, V-434 q5, docs/BELOW.md): hourly it reads the lines that
// wake them; from the next dusk they walk for `host.nights` nights and lie in their graves by day,
// until the nights are done, or each has been laid, burned or put under a cairn.
import type { System } from '../sim/index.ts';
import { boutsOf } from '../herding/index.ts';
import { cairnGraves, settleGraves } from './settle.ts';
import { HOST_TABLES, hostNow } from './tables.ts';
import { wakeDead } from './testhost.ts';
import { dusk, isHour, isLight, listen } from './wake.ts';
import { dawn, homeMinute, maybeOver, nightMinute } from './walk.ts';

export const hostSystem: System = {
  id: 'host',
  every: 'minute',
  stream: 'host',
  tables: HOST_TABLES,
  emits: [
    ...[
      'host.rose',
      'host.still',
      'host.again',
      'host.stood',
      'host.fought',
      'host.laid',
      'host.unmet',
    ],
    ...['host.cairns', 'host.settled', 'host.short', 'host.over'],
  ],
  initialState: { seen: 0 },
  commands: {
    cairnGraves: (ctx, _command, cause) => cairnGraves(ctx, cause),
    // Test mode only: the dead woken at once for the screens' check.
    wakeDead: (ctx, _command, cause) => wakeDead(ctx, cause),
  },
  run(ctx) {
    const { night } = ctx.content.host;
    if (ctx.world.tick % 60 === 0) listen(ctx);
    const host = hostNow(ctx.world);
    if (!host) return;
    if (host['state'] === 'walk') {
      nightMinute(ctx, host);
      if (isLight(ctx) && !boutsOf(ctx.world).some((x) => x['kind'] === 'host')) dawn(ctx, host);
    } else {
      if (host['state'] === 'day') homeMinute(ctx, host);
      if (isHour(ctx, ctx.content.work.hours.to)) settleGraves(ctx, host);
      if (isHour(ctx, night.from) && (host['nights'] as number) < ctx.content.host.nights)
        dusk(ctx, host);
    }
    if (host['rose'] && host['state'] !== 'over') maybeOver(ctx, host);
  },
};
