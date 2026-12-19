// The zealot who hunts witches (6E Slice 4 part B, V-262 q4 to q6, q8 A): a holder whose stage
// acts `blame` names someone for the valley's latest strange misfortune (callings.json
// `dark.misfortune`, tallied as lines come in): the nearest to it of the grown-ups who are
// outsiders (`accuse.roles`), live apart in a cell or walk another strange path (V-264), never
// kin or a friend (`dark.blamed`, a tale).
// A stage that acts `accuse` speaks it at the next moot: those there who fear the named one from a
// spell or sign of theirs (V-334 q2), or are the zealot's friends, agree; the accused's kin and friends never do. With `accuse.share` per
// cent agreeing, the Strange ways law decides: Welcome shuns them, Watch watches them and a
// second accusation within `watch` days casts them out, Drive out casts them out at once. Too
// few, and the zealot is shamed for life. A child is never blamed. Ready to accuse with nobody
// marked to blame, the path ends `dry` (`accuse.nobody`).
import { list, TICKS_PER_DAY, type EntityRow, type SimEvent } from '../core/index.ts';
import { cameTo, talkersOf } from '../colony/index.ts';
import { castOut } from '../defy/index.ts';
import { alive, cellOf, darkActs, far, kinOf, pathOf, personOf } from '../entity/index.ts';
import { grown } from '../family/index.ts';
import { fearsOf } from '../gift/index.ts';
import { settingOf } from '../law/index.ts';
import { findEvent } from '../log/index.ts';
import { addMemory } from '../needs/index.ts';
import { rolesOf } from '../self/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { endPath } from './end.ts';
import { openPaths, secretOf } from './tables.ts';
import { STRANGE_WAYS } from './ways.ts';

const blameKey = (row: EntityRow) => `blame#${row.id}`;

/** A new line that is a strange misfortune: the valley's latest, its tick and its kind. */
export function misfortune(ctx: SystemContext, e: SimEvent): void {
  const { world, content, state } = ctx;
  const k = content.callings.dark.misfortune.findIndex(
    (m) =>
      m.event === e.type &&
      (!m.after || e.causes.some((c) => findEvent(world.log, c)?.type === m.after)),
  );
  if (k < 0) return;
  Object.assign(state, { misfortune: e.id, 'misfortune@': e.tick, 'misfortune#': k });
}

/** Whether path `id` is one that blames (an act `blame` on a stage): the zealot never marks its
 * own kind (V-373, read from content, not an id). */
const blamer = (ctx: SystemContext, id: string): boolean =>
  !!ctx.content.callings.callings.find((c) => c.id === id)?.stages.some((s) => s.acts?.blame);

/** Whether `q` is the kind the zealot marks: an outsider, one living apart in a cell, or one
 * walking another strange path (callings.json `dark.strange`: the strange one, the prophet). */
function marked(ctx: SystemContext, q: EntityRow): boolean {
  const { roles } = ctx.content.callings.dark.accuse;
  const path = pathOf(ctx.world, q.id)?.['path'] as string | undefined;
  return (
    !!cellOf(ctx.world, q.id) ||
    (!!path && !blamer(ctx, path) && ctx.content.callings.dark.strange.includes(path)) ||
    rolesOf(ctx.world, q.id).some((r) => roles.includes(r['role'] as string))
  );
}

/** The one `p` blames: of the marked, the nearest to the misfortune's first actor (else to `p`). */
function markOf(ctx: SystemContext, p: EntityRow): EntityRow | undefined {
  const { world, content, state } = ctx;
  const friends = new Set(talkersOf(world, content, p));
  const at = findEvent(world.log, state['misfortune'] ?? 0)?.actors[0];
  const by = personOf(world, at ?? 0);
  const from = by && by['status'] === 'alive' ? by : p;
  return alive(world)
    .filter((q) => q.id !== p.id && grown(world, content, q) && !kinOf(world, p, q.id))
    .filter((q) => !friends.has(q.id) && marked(ctx, q))
    .sort((a, b) => far(from, a) - far(from, b) || a.id - b.id)[0];
}

/** `p` puts the misfortune on someone. */
function blame(ctx: SystemContext, row: EntityRow, p: EntityRow): void {
  if (!ctx.state['misfortune']) return;
  const q = markOf(ctx, p);
  if (q) blameOn(ctx, row, p, q);
}

/** `p` puts the misfortune on `q` (the zealot's mark, or the witch-hunter's, hunt.ts). */
export function blameOn(ctx: SystemContext, row: EntityRow, p: EntityRow, q: EntityRow): void {
  const { content, state } = ctx;
  const what = content.callings.dark.misfortune[state['misfortune#'] ?? 0]?.word ?? '';
  const line = ctx.emit('dark.blamed', {
    causes: [state['misfortune'] ?? 0, row['line'] as number].filter((c) => c > 0),
    actors: [q.id, p.id],
    data: { name: q['name'] as string, zealot: p['name'] as string, what, secret: secretOf(row) },
  });
  row['about'] = q.id;
  Object.assign(state, { [blameKey(row)]: line, [`${blameKey(row)}#`]: state['misfortune#'] ?? 0 });
}

/** Daily: a zealot due to blame someone does. */
export function zealotDay(ctx: SystemContext): void {
  const { world, content } = ctx;
  for (const row of openPaths(world)) {
    const acts = darkActs(world, content, row['person'] as number);
    if (row['about'] || !acts.blame) continue;
    const p = personOf(world, row['person'])!;
    blame(ctx, row, p);
    // Ready to accuse with nobody to put it on: the curse talk dies away.
    if (!row['about'] && acts.accuse && !markOf(ctx, p))
      endPath(ctx, row, 'dry', row['line'] as number, ctx.content.callings.dark.accuse.nobody);
  }
}

/** Who at the moot agrees with `p` that `q` is to blame: those who fear `q` from a spell or sign
 * of theirs seen or heard of (gift `fearsOf`, V-334 q2, amending V-262 q6's blame tale), and `p`'s
 * friends; never `q`'s kin or friends. */
function agreeing(ctx: SystemContext, p: EntityRow, q: EntityRow, there: EntityRow[]) {
  const { world, content } = ctx;
  const theirs = new Set(talkersOf(world, content, q));
  const ours = new Set(talkersOf(world, content, p));
  const fear = new Set(fearsOf(world, content, q.id));
  return there.filter(
    (x) => !kinOf(world, q, x.id) && !theirs.has(x.id) && (ours.has(x.id) || fear.has(x.id)),
  );
}

/** The path's later stage that hunts one cast out (acts `track`), else -1. */
function trackStage(ctx: SystemContext, row: EntityRow): number {
  const def = ctx.content.callings.callings.find((c) => c.id === row['path']);
  const k = def?.stages.findIndex((st) => !!st.acts?.track) ?? -1;
  return k > (row['stage'] as number) ? k : -1;
}

type Outcome = 'shun' | 'watch' | 'drive' | 'again';

/** What the Strange ways law makes of an agreed accusation (callings.json `accuse.outcomes`). */
function outcome(ctx: SystemContext, q: EntityRow): Outcome {
  const { world, content, state } = ctx;
  const a = content.callings.dark.accuse;
  const setting = settingOf(world, content, STRANGE_WAYS).id;
  const k = `watched#${q.id}`;
  const again = world.tick - (state[k] ?? -Infinity) < a.watch * TICKS_PER_DAY;
  if (setting === 'drive') return 'drive';
  if (setting === 'watch' && again) return 'again';
  if (setting === 'watch') {
    state[k] = world.tick;
    return 'watch';
  }
  return 'shun';
}

/** The grown kin of `q`, named before the moot by `p`, hold it against `p` for life (accuse `kin`,
 * one of the avenger's wrongs, 6E balance). */
function kinHold(ctx: SystemContext, q: EntityRow, p: EntityRow, line: number): void {
  const { world, content } = ctx;
  const kin = alive(world).filter(
    (x) => x.id !== p.id && x.id !== q.id && kinOf(world, q, x.id) && grown(world, content, x),
  );
  for (const k of kin) addMemory(ctx, k.id, content.callings.dark.accuse.kin, line, p.id);
}

/** At the moot: `p` accuses the one they blame in front of everyone there. */
function accuse(ctx: SystemContext, row: EntityRow, p: EntityRow, m: EntityRow): void {
  const { world, content, state } = ctx;
  const q = personOf(world, row['about']);
  if (!q || q['status'] !== 'alive') return;
  const there = cameTo(m)
    .map((id) => personOf(world, id))
    .filter(
      (x): x is EntityRow => !!x && x.id !== p.id && x.id !== q.id && grown(world, content, x),
    );
  // Nobody there to hear it: the blame waits for the next moot.
  if (!there.length) return;
  const told = state[blameKey(row)] ?? 0;
  const yes = agreeing(ctx, p, q, there);
  const a = content.callings.dark.accuse;
  const agreed = yes.length * 100 >= a.share * there.length;
  const kind = agreed ? outcome(ctx, q) : 'none';
  const then = a.outcomes[kind].replace('{name}', q['name'] as string);
  const cast = kind === 'drive' || kind === 'again';
  const what = content.callings.dark.misfortune[state[`${blameKey(row)}#`] ?? 0]?.word ?? '';
  const line = ctx.emit('dark.accused', {
    causes: [told, m['line'] as number].filter((c) => c > 0),
    actors: [q.id, p.id, ...yes.map((x) => x.id)],
    data: {
      ...{ name: q['name'] as string, zealot: p['name'] as string, what, then },
      ...{
        agreed: yes.length ? list(yes.map((x) => x['name'] as string)) : 'nobody',
        n: yes.length,
        of: there.length,
      },
    },
  });
  delete state[blameKey(row)];
  delete state[`${blameKey(row)}#`];
  if (!agreed) {
    endPath(ctx, row, 'rebuffed', line, then);
    return;
  }
  if (kind === 'shun') addMemory(ctx, q.id, a.shunned, line, p.id);
  kinHold(ctx, q, p, line);
  if (cast) castOut(ctx, q, [undefined, undefined], line, a.act);
  // The witch-hunter leads the hunt for one cast out (a later stage that acts `track`, hunt.ts).
  const track = cast ? trackStage(ctx, row) : -1;
  if (track > 0) Object.assign(row, { stage: track, since: world.tick, line });
  else endPath(ctx, row, 'named', line, then);
}

/** At a moot: each zealot whose stage acts `accuse` and who blames someone speaks. */
export function zealotMoot(ctx: SystemContext, m: EntityRow): void {
  const { world, content, state } = ctx;
  for (const row of openPaths(world)) {
    const p = personOf(world, row['person'])!;
    if (p['status'] !== 'alive' || !row['about'] || !state[blameKey(row)]) continue;
    if (!darkActs(world, content, p.id).accuse) continue;
    // Only a blame older than the moot is spoken there.
    if ((state[blameKey(row)] ?? 0) >= (m['line'] as number)) continue;
    accuse(ctx, row, p, m);
  }
}
