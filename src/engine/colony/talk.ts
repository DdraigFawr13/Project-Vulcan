// What is said at the moot (6D Slice 3, V-248 q2): each faction's open petition is spoken, cried
// out at a protest against its law; and a law set since the last moot is talked over by the
// `moot.speakers` most trusted who came, each for or against it by their own answer. Everyone who
// came leans their way (`lean` each, for less against) until the next moot (law `leans.ts`).
import { ofPerson } from '../entity/index.ts';
import { list, type EntityRow } from '../core/index.ts';
import { lawDef, settingOf } from '../law/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { trustOf } from './elder.ts';
import { cameTo, factionsOf } from './tables.ts';

/** Each open petition is spoken at the moot, with a line citing it. */
export function speakPetitions(ctx: SystemContext, m: EntityRow, line: number): void {
  const { world, content } = ctx;
  for (const f of factionsOf(world)) {
    if (f['state'] !== 'open') continue;
    const def = lawDef(content, f['law'] as string)!;
    const asks = def.settings.find((s) => s.id === f['asks'])!;
    const loud = m['protest'] === def.id;
    const how = loud ? 'cried out' : (f['spoken'] as number) > 0 ? 'asked again' : 'asked';
    f['spoken'] = (f['spoken'] as number) + 1;
    ctx.emit('colony.mootPetition', {
      causes: [f['petition'] as number, line],
      actors: f['members'] as number[],
      data: {
        ...{ faction: f['name'] as string, how, law: def.law, asks: asks.name },
        setting: settingOf(world, content, def.id).name,
      },
    });
  }
}

/** The law set most lately since `since` (a tick), if any is set away from its custom. */
function changedSince(ctx: SystemContext, since: number): EntityRow | undefined {
  const { world, content } = ctx;
  return (world.entities['law'] ?? [])
    .filter((r) => (r['changed'] as number) > since)
    .filter(
      (r) =>
        settingOf(world, content, r['law'] as string).id !==
        lawDef(content, r['law'] as string)?.start,
    )
    .sort((a, b) => (b['changed'] as number) - (a['changed'] as number) || b.id - a.id)[0];
}

/** A law set since the last moot is talked over by the most trusted who came. */
export function talkOver(
  ctx: SystemContext,
  m: EntityRow,
  came: EntityRow[],
  line: number,
  since: number,
): void {
  const { world, content } = ctx;
  const row = changedSince(ctx, since);
  if (!row) return;
  const law = row['law'] as string;
  const answerOf = (p: EntityRow) => ofPerson(world, 'answer', p.id).find((a) => a['law'] === law);
  const speakers = came
    .filter((p) => answerOf(p))
    .map((p) => ({ p, trust: trustOf(world, content, p).trust }))
    .sort((a, b) => b.trust - a.trust || a.p.id - b.p.id)
    .slice(0, content.colony.moot.speakers)
    .map((s) => s.p);
  if (!speakers.length) return;
  const pro = speakers.filter((p) => answerOf(p)!['answer'] === 'obeys');
  const con = speakers.filter((p) => !pro.includes(p));
  const name = (ps: EntityRow[]) => list(ps.map((p) => p['name'] as string));
  const words = [
    pro.length ? `${name(pro)} spoke for it` : '',
    con.length ? `${name(con)}${pro.length ? '' : ' spoke'} against it` : '',
  ]
    .filter(Boolean)
    .join(' and ');
  const talk = ctx.emit('colony.mootTalk', {
    causes: [line, row['line'] as number, ...speakers.map((p) => answerOf(p)!['line'] as number)],
    actors: speakers.map((p) => p.id),
    data: {
      ...{ words, law: lawDef(content, law)!.law, count: String(cameTo(m).length) },
      setting: settingOf(world, content, law).name,
    },
  });
  Object.assign(m, { law, talk, lean: (pro.length - con.length) * content.colony.moot.lean });
}
