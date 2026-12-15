// The necromancer (P7 Slice 8 part 1, V-357 q1 and q2). Their keeper walks a callings.json dark
// path; the acts of the stages reached (entity `darkActs`) are worked once a day at callings.json
// `dark.dead.hour`, at the grave of the one they mourn (the path's `about`): `sit` (a line, the
// first stage's feed), `speak` (one true thing the dead knew: who robbed their grave, where they
// hid something (left free for the haulers), a tale of theirs grown in the telling put right; the grief eases `ease` days and
// they hold `spoke`), and `raise` (raise.ts). Nothing is said at a child's grave, and none of it
// under the dead law at Burn (the pyre leaves no grave). All of it, a beast's raising too, waits
// on the mourned one's grave: the path is about that grave.
import { clockAt, pronouns, TICKS_PER_DAY, type DarkActs, type EntityRow } from '../core/index.ts';
import { gravesOf } from '../build/index.ts';
import { darkActs, personOf, tableOf } from '../entity/index.ts';
import type { Schemas } from '../entity/index.ts';
import { itemDef, itemsOf } from '../goods/index.ts';
import { findEvent } from '../log/index.ts';
import { settingOf } from '../law/index.ts';
import { addMemory, memoriesOf } from '../needs/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { raise } from './raise.ts';

export const DEAD_TABLES: Schemas = {
  /** One raised (raise.ts): `kind` beast or worker, the dead person `of` (0 for a beast), `what`
   * in words, by necromancer `by`, guarding house `home` till tick `until`; `seen` how many saw
   * it, `heard` the moot line that heard it. */
  raised: {
    ...{ kind: 'text', of: 'entity', what: 'text', by: 'entity', home: 'entity' },
    ...{ until: 'int', line: 'event', seen: 'count', heard: 'event' },
  },
};

/** Every necromancer's path row still walked. */
export const necromancers = (ctx: SystemContext): EntityRow[] =>
  tableOf(ctx.world, 'path').filter(
    (r) => r['path'] === ctx.content.callings.dark.dead.path && !r['ended'],
  );

/** The pyre law stands: no grave is left to sit at or raise from. */
export const burning = (ctx: SystemContext): boolean =>
  settingOf(ctx.world, ctx.content, ctx.content.health.burial.law).rite === 'burn';

/** The grave of `dead` on the ground (not a pyre's), filled, a grown-up's. */
export const graveOf = (ctx: SystemContext, dead: number): EntityRow | undefined =>
  gravesOf(ctx.world).find(
    (g) =>
      g['person'] === dead && (g['x'] as number) >= 0 && g['state'] === 'filled' && !g['young'],
  );

/** Due when `every` days passed since the act's last (state key `key`). */
const due = (ctx: SystemContext, key: string, every: number): boolean =>
  ctx.world.tick - (ctx.state[key] ?? -Infinity) >= every * TICKS_PER_DAY;

/** The words for the ground at grave `g`: a grave or a cairn. */
export const groundWord = (ctx: SystemContext, g: EntityRow): string =>
  ctx.content.callings.dark.dead.words[g['rite'] === 'cairn' ? 'cairn' : 'grave'];

/** Daily at `dark.dead.hour`: each necromancer's acts. */
export function deadDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  if (clockAt(world.tick, content.calendar).hour !== content.callings.dark.dead.hour) return;
  if (burning(ctx)) return;
  for (const row of necromancers(ctx)) {
    const p = personOf(world, row['person']);
    if (p?.['status'] !== 'alive') continue;
    act(ctx, row, p, darkActs(world, content, p.id));
  }
}

function act(ctx: SystemContext, row: EntityRow, p: EntityRow, acts: DarkActs): void {
  const dead = personOf(ctx.world, row['about']);
  const g = dead && graveOf(ctx, dead.id);
  if (!dead || !g) return;
  if (acts.raise && due(ctx, `raise@${p.id}`, acts.raise.every) && raise(ctx, row, p))
    ctx.state[`raise@${p.id}`] = ctx.world.tick;
  if (acts.speak && due(ctx, `speak@${p.id}`, acts.speak.every)) {
    speak(ctx, p, dead, g);
    ctx.state[`speak@${p.id}`] = ctx.world.tick;
  } else if (acts.sit && due(ctx, `sit@${p.id}`, acts.sit.every)) {
    ctx.emit('rite.sat', {
      causes: [g['buried'] as number, row['line'] as number].filter((l) => l > 0),
      actors: [p.id, dead.id],
      data: { name: p['name'] as string, dead: dead['name'] as string, grave: groundWord(ctx, g) },
    });
    ctx.state[`sit@${p.id}`] = ctx.world.tick;
  }
}

interface Truth {
  words: string;
  cite: number;
  /** Who it names, if anyone. */
  other: number;
}

/** Who opened `g`: the robbing line's first actor, if the line is still in the ledger. */
function robberOf(ctx: SystemContext, g: EntityRow): number {
  const line = g['robbed'] as number;
  const e = line ? findEvent(ctx.world.log, line) : undefined;
  return e?.actors[0] ?? 0;
}

/** The one true thing `dead` tells, first of: their grave's robber, their hidden things, a tale. */
function truthOf(ctx: SystemContext, p: EntityRow, dead: EntityRow, g: EntityRow): Truth {
  const { world, content } = ctx;
  const w = content.callings.dark.dead.words;
  const pro = pronouns(dead);
  const robber = personOf(world, robberOf(ctx, g));
  if (robber && robber.id !== p.id) {
    addMemory(ctx, p.id, 'grave-robbed', g['robbed'] as number, robber.id);
    const words = w.robber.replace('{other}', robber['name'] as string);
    return { words, cite: g['robbed'] as number, other: robber.id };
  }
  const hid = itemsOf(world).filter(
    (i) => i['owner'] === dead.id && ['hid', 'hoard'].includes(i['state'] as string),
  );
  if (hid.length) {
    const n = hid.reduce((s, i) => s + (i['count'] as number), 0);
    const what = `${n} ${itemDef(content, hid[0]!['kind'] as string)?.name ?? 'things'}`;
    for (const i of hid) Object.assign(i, { state: '', owner: 0, holder: 0 });
    return {
      words: w.hidden.replace('{they}', pro.they).replace('{what}', what),
      cite: 0,
      other: 0,
    };
  }
  return grownTale(ctx, p, dead) ?? { words: w.none, cite: 0, other: 0 };
}

/** A tale `p` holds of `dead` grown past its truth, put right. */
function grownTale(ctx: SystemContext, p: EntityRow, dead: EntityRow): Truth | undefined {
  const { world, content } = ctx;
  const stories = new Map(
    tableOf(world, 'story')
      .filter((s) => s['about'] === dead.id)
      .map((s) => [s.id, s]),
  );
  for (const t of tableOf(world, 'tale').filter((x) => x['person'] === p.id)) {
    const s = stories.get(t['story'] as number);
    const truth = content.tales.tales.find((d) => d.id === s?.['tale'])?.truth ?? 1;
    if (!s || (t['level'] as number) <= truth) continue;
    t['level'] = truth;
    const teller = personOf(world, t['teller']);
    const words = content.callings.dark.dead.words.tale
      .replace('{other}', (teller?.['name'] as string) ?? 'the valley')
      .replace('{them}', pronouns(dead).them);
    return { words, cite: s['event'] as number, other: teller?.id ?? 0 };
  }
  return undefined;
}

/** Speaking with `dead` at grave `g`: one true thing, the grief eased, a memory of it. */
function speak(ctx: SystemContext, p: EntityRow, dead: EntityRow, g: EntityRow): void {
  const { world, content } = ctx;
  const d = content.callings.dark.dead;
  const truth = truthOf(ctx, p, dead, g);
  const line = ctx.emit('rite.spoke', {
    causes: [truth.cite, g['buried'] as number].filter((l) => l > 0),
    actors: [p.id, dead.id, ...(truth.other ? [truth.other] : [])],
    data: {
      ...{ name: p['name'] as string, dead: dead['name'] as string },
      ...{ grave: groundWord(ctx, g), truth: truth.words },
    },
  });
  const ease = d.ease * TICKS_PER_DAY;
  for (const m of memoriesOf(world, p.id).filter((x) => x['about'] === dead.id))
    if (d.close.includes(m['memory'] as string))
      m['until'] = Math.max(world.tick, (m['until'] as number) - ease);
  addMemory(ctx, p.id, d.spoke, line, dead.id);
}
