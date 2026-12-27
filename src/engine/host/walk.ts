// A night of the walking dead (V-434 q5): each goes from the grave to what it lost and stands
// there till the light. Grown-ups up and about near one, and the one it seeks, woken at the door,
// weigh standing in its way (herding `fightRaiders`), once a night for each of the dead; nobody
// else is touched, never a child, never its own kin. One who stands and wins lays it for good.
import { cheb, countWord, list, pronouns, type EntityRow } from '../core/index.ts';
import { spotOf, stepAlong, walkTo } from '../band/index.ts';
import { alive, entityOf, kinOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import {
  boutOf,
  boutsOf,
  fightRaiders,
  sheltered,
  upAndAbout,
  type FoeKind,
} from '../herding/index.ts';
import { homeHouse, isDown } from '../health/index.ts';
import { addMemory } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { arrived, countWords, fillWords, nameInLife, restless, walkersOfHost } from './tables.ts';

/** One minute of the night. */
export function nightMinute(ctx: SystemContext, host: EntityRow): void {
  const up = walkersOfHost(ctx.world, host).filter((w) => w['state'] === 'in');
  for (const w of up) {
    // One in a fight goes no farther (P8 Slice 10).
    if (boutOf(ctx.world, w.id)) continue;
    if ((w['path'] as number[]).length) stepAlong(ctx, w, false);
    else if (!w['stood'] && arrived(w)) stand(ctx, host, w);
  }
  const fighting = boutsOf(ctx.world).filter((x) => x['kind'] === 'host');
  for (const x of fighting) goOn(ctx, host, x);
  for (const w of up) if (w['state'] === 'in' && !w['met']) meet(ctx, host, w);
}

/** `w` has reached the door, or the green: said once for each of them, the first time. */
function stand(ctx: SystemContext, host: EntityRow, w: EntityRow): void {
  const { world, content } = ctx;
  const to = personOf(world, w['to']);
  w['stood'] = 1;
  const { their } = pronouns(personOf(world, w['person'])!);
  const at = fillWords(content.host.words[`at.${w['goal'] as string}`]!, {
    ...{ name: (to?.['name'] as string | undefined) ?? '', their },
  });
  const line = ctx.emit('host.stood', {
    causes: [host['night'] as number],
    actors: [w['person'] as number, ...(to ? [to.id] : [])],
    data: { dead: nameInLife(world, w), at },
  });
  // Every grown-up under that roof knows who is outside.
  const home = to ? homeHouse(world, content, to) : 0;
  if (home)
    for (const q of alive(world))
      if (grown(world, content, q) && homeHouse(world, content, q) === home)
        dread(ctx, host, q, line);
}

/** `q` dreads the walking dead: one memory for each host, however often they are seen. */
function dread(ctx: SystemContext, host: EntityRow, q: EntityRow, line: number): void {
  const seen = host['seen'] as number[];
  if (seen.includes(q.id)) return;
  host['seen'] = [...seen, q.id];
  addMemory(ctx, q.id, ctx.content.host.dread, line);
}

/** Grown-ups in the way of `w`: up and about near it and not sheltering indoors, or the one it seeks, woken at the door. */
function inTheWay(ctx: SystemContext, w: EntityRow): EntityRow[] {
  const { world, content } = ctx;
  const { near } = content.host;
  const sought = (q: EntityRow) =>
    q.id === w['to'] && arrived(w) && q['z'] === 0 && !isDown(world, q.id);
  return alive(world).filter(
    (q) =>
      grown(world, content, q) &&
      cheb(spotOf(q), spotOf(w)) <= (sought(q) ? near * 2 : near) &&
      ((upAndAbout(ctx, q) && !sheltered(ctx, q)) || sought(q)),
  );
}

/** Those of `folk` with no kin in `party`: none of the dead ever strikes, or is struck by, their
 * own. */
const notKin = (ctx: SystemContext, party: readonly EntityRow[], folk: readonly EntityRow[]) =>
  folk.filter((q) => !party.some((o) => kinOf(ctx.world, personOf(ctx.world, o['person'])!, q.id)));

/** Another round of fight `x`, with whoever has come into the way of those still up. */
function goOn(ctx: SystemContext, host: EntityRow, x: EntityRow): void {
  const party = walkersOfHost(ctx.world, host).filter((w) =>
    (x['foes'] as number[]).includes(w.id),
  );
  const come = alive(ctx.world).filter((q) =>
    party.some((w) => w['state'] === 'in' && inTheWay(ctx, w).includes(q)),
  );
  for (const q of come) dread(ctx, host, q, host['night'] as number);
  round(ctx, host, party, spotOf(party[0]!), notKin(ctx, party, come));
}

/** Whoever is in the way of `w` weighs standing against it and the dead beside it. */
function meet(ctx: SystemContext, host: EntityRow, w: EntityRow): void {
  const { world, content } = ctx;
  const { near } = content.host;
  const folk = inTheWay(ctx, w);
  if (!folk.length) return;
  for (const q of folk) dread(ctx, host, q, host['night'] as number);
  const party = walkersOfHost(world, host).filter(
    (o) => o['state'] === 'in' && !o['met'] && cheb(spotOf(o), spotOf(w)) <= near,
  );
  const others = notKin(ctx, party, folk);
  // Kin only: it passes them by, and another it meets tonight may still stand.
  if (!others.length) return;
  for (const o of party) o['met'] = 1;
  round(ctx, host, party, spotOf(w), others);
}

/** A round of the fight between `party` of the dead and those of `folk` who stand, a minute each. */
function round(
  ctx: SystemContext,
  host: EntityRow,
  party: readonly EntityRow[],
  at: { x: number; y: number },
  folk: readonly EntityRow[],
): void {
  const { world, content } = ctx;
  const fought = fightRaiders(
    ctx,
    ctx.rng(),
    {
      ...{ neighbour: '', raiders: party, weapon: content.host.weapon },
      ...{ strike: content.host.strike, at, cause: host['night'] as number },
      foe: foeKind(ctx),
    },
    folk,
  );
  if (fought.ended === 'on') return;
  if (fought.ended === 'none') {
    if (fought.ran && !host['ran']) {
      host['ran'] = 1;
      ctx.emit('host.unmet', {
        causes: [host['night'] as number],
        data: { dead: list(party.map((o) => nameInLife(world, o))), ran: fought.ran },
      });
    }
    return;
  }
  // Those put down are laid for good even where the rest go on; magic that only held or drove some
  // off lays none of them (V-443).
  const all = fought.ended === 'broke' && !fought.off;
  const down = all ? party : party.filter((o) => o['state'] !== 'in');
  if (!down.length) return;
  lay(ctx, down, fought.line);
  for (const o of down) toGrave(ctx, o);
}

function foeKind(ctx: SystemContext): FoeKind {
  const { words } = ctx.content.host;
  return { event: 'host.fought', kind: 'host', words, counts: 1, tough: 1, harm: words['harm']! };
}

/** Those of `party` are laid for good, by the fight `line`. */
function lay(ctx: SystemContext, party: readonly EntityRow[], line: number): void {
  for (const w of party) Object.assign(w, { state: 'laid', path: [] });
  ctx.emit('host.laid', {
    causes: [line],
    actors: party.map((w) => w['person'] as number),
    data: {
      names: list(party.map((w) => nameInLife(ctx.world, w))),
      ...{ do: party.length > 1 ? 'lie' : 'lies' },
    },
  });
}

/** `w` lies in its own grave again. */
export function toGrave(ctx: SystemContext, w: EntityRow): void {
  const g = entityOf(ctx.world, 'grave', w['grave'] as number);
  if (g && (g['x'] as number) >= 0) Object.assign(w, { x: g['x'], y: g['y'], z: 0, path: [] });
}

/** First light: those still walking turn back for their graves. */
export function dawn(ctx: SystemContext, host: EntityRow): void {
  const { world } = ctx;
  Object.assign(host, { state: 'day', nights: (host['nights'] as number) + 1 });
  for (const w of restless(world, host)) {
    const g = entityOf(world, 'grave', w['grave'] as number)!;
    w['state'] = 'off';
    if (!walkTo(ctx, w, { x: g['x'] as number, y: g['y'] as number, z: 0 })) {
      w['state'] = 'rest';
      toGrave(ctx, w);
    }
  }
}

/** One minute of the morning: they walk back and lie down. */
export function homeMinute(ctx: SystemContext, host: EntityRow): void {
  for (const w of walkersOfHost(ctx.world, host)) {
    if (w['state'] !== 'off') continue;
    stepAlong(ctx, w, false);
    if ((w['path'] as number[]).length) continue;
    w['state'] = 'rest';
    toGrave(ctx, w);
  }
}

/** Over once the nights are done and all lie down, or the last is laid for good. */
export function maybeOver(ctx: SystemContext, host: EntityRow): void {
  const { world, content } = ctx;
  const left = restless(world, host);
  const done = (host['nights'] as number) >= content.host.nights;
  if (left.length && !(done && left.every((w) => w['state'] === 'rest'))) return;
  host['state'] = 'over';
  ctx.emit('host.over', {
    causes: [host['night'] as number],
    data: {
      why: fillWords(content.host.words[left.length ? 'over.nights' : 'over.laid']!, {
        n: countWord(content, content.host.nights),
      }),
      ...{ count: countWords(content, walkersOfHost(world, host).length) },
    },
  });
}
