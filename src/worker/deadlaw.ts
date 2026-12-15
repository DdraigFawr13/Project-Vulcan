// The dead law's row on the Laws sheet (6E Slice 8, V-329 q2), after Killing like it: what each
// setting does, how each faith in the valley takes it (laws.json `faiths`), this year's dead by
// how they were laid to rest, with those laid by night against the law and the graves robbed, and
// the last three of those lines. Read from the graves (build `grave`: `rite`, `buried`, `line`,
// `robbed`), whose lines the ledger keeps; words from laws.json `words.dead`. A pure read.
import { content } from '../content/index.ts';
import {
  clockAt,
  creedsOf,
  holdersOf,
  lawDef,
  list,
  recordOf,
  tableOf,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import type { RuledLawView } from './protocol-law.ts';
import type { LedgerLine } from './protocol.ts';
import { fillWords } from './when.ts';

type Line = (e: SimEvent | Stub) => LedgerLine;

/** The dead law's id (health.json `burial.law`). */
export const DEAD = content.health.burial.law;

const words = content.laws.words.dead;

/** "for Burn, against Bury." by the settings each faith leans on. */
function leanOf(faith: string): string {
  const settings = lawDef(content, DEAD)?.settings ?? [];
  const by = (sign: number) =>
    settings.filter((s) => Math.sign(s.faiths?.[faith] ?? 0) === sign).map((s) => s.name);
  const pro = by(1);
  const con = by(-1);
  if (!pro.length && !con.length) return `${words.none}.`;
  return fillWords(words.faith, {
    for: pro.length ? fillWords(words.for, { settings: list(pro) }) : '',
    and: pro.length && con.length ? ', ' : '',
    against: con.length ? fillWords(words.against, { settings: list(con) }) : '',
  });
}

/** Each creed held in the valley, its holders and how its faith takes the law. */
function faithsOf(world: WorldState): { name: string; n: number; text: string }[] {
  return creedsOf(world)
    .map((c) => ({ c, n: holdersOf(world, c.id).length }))
    .filter(({ n }) => n > 0)
    .map(({ c, n }) => ({ name: c['name'] as string, n, text: leanOf(c['faith'] as string) }));
}

/** This year's lines from the graves: each laid to rest by its rite, laid by night, robbed. */
function yearOf(world: WorldState) {
  const year = clockAt(world.tick, content.calendar).year;
  const thisYear = (id: number) => {
    const e = id ? recordOf(world, id) : undefined;
    return e && clockAt(e.tick, content.calendar).year === year ? e : undefined;
  };
  const counts = { bury: 0, burn: 0, cairn: 0, night: 0, robbed: 0 };
  const lines: (SimEvent | Stub)[] = [];
  for (const g of tableOf(world, 'grave')) {
    const laid = thisYear(g['buried'] as number);
    if (laid) {
      const rite = (g['rite'] as string) || 'bury';
      if (rite === 'bury' || rite === 'burn' || rite === 'cairn') counts[rite] += 1;
      lines.push(laid);
      const took = recordOf(world, g['line'] as number);
      if (took?.type === 'work.tookUpBurialOwn') counts.night += 1;
    }
    const robbed = thisYear(g['robbed'] as number);
    if (robbed) {
      counts.robbed += 1;
      lines.push(robbed);
    }
  }
  return { counts, lines: lines.sort((a, b) => b.id - a.id).slice(0, 3) };
}

/** The dead law's row: what each setting does, the faiths, this year's dead and its lines. */
export function deadView(world: WorldState, line?: Line): NonNullable<RuledLawView['dead']> {
  const settings = lawDef(content, DEAD)?.settings ?? [];
  const { counts, lines } = yearOf(world);
  const faiths = faithsOf(world);
  return {
    each: settings
      .map((s) => fillWords(words.each, { name: s.name, about: s.about ?? '' }))
      .join(' '),
    faithsHead: words.faiths,
    faiths,
    ...(!faiths.length && { noFaith: words.noFaith }),
    yearHead: words.year,
    tally: fillWords(words.tally, counts),
    lines: line ? lines.map(line) : [],
  };
}
