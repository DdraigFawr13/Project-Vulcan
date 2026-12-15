// The gift on the person sheet (P7 Slice 5, V-338): a section at the top of the Skills tab, for
// the player alone, tagged Secret until the valley holds a tale of the person's magic and Known
// after; and the school mark on a Gifted face. Every word is gift.json `sheet`'s and every
// number the engine's rows (GAME-02): a pure read, never a lever (V-041).
import { content } from '../content/index.ts';
import {
  castsToday,
  giftOf,
  grown,
  isGifted,
  pathOf,
  pronouns,
  storiesOf,
  tableOf,
  taleText,
  TICKS_PER_DAY,
  type EntityRow,
  type WorldState,
} from '../engine/index.ts';
import type { KnownGiftedView } from './protocol-law.ts';
import type { GiftRow, WalkerView } from './protocol-people.ts';
import { clockView } from './views.ts';
import { fillWords as fill } from './when.ts';

const words = () => content.gift.sheet;
const schoolName = (id: string): string =>
  (content.schools.find((s) => s.id === id)?.name ?? id).toLowerCase();
const living = (world: WorldState, id: number): boolean => {
  const p = (world.entities['person'] ?? []).find((r) => r.id === id);
  return !!p && p['status'] !== 'dead' && p['status'] !== 'buried';
};

/** How the valley knows of `person`'s magic: the newest tale of it (gift.json `sheet.tales`)
 * that a living person other than them holds, its first day held and how many hold one. */
export function giftKnown(
  world: WorldState,
  person: number,
): { text: string; why: number; day: number; heard: number } | undefined {
  const tales = new Set(words().tales);
  const stories = storiesOf(world).filter(
    (s) => s['about'] === person && tales.has(s['tale'] as string),
  );
  if (!stories.length) return undefined;
  const ids = new Set(stories.map((s) => s.id));
  const held = tableOf(world, 'tale').filter(
    (t) =>
      ids.has(t['story'] as number) &&
      t['person'] !== person &&
      living(world, t['person'] as number),
  );
  if (!held.length) return undefined;
  const heard = new Set(held.map((t) => t['person'] as number)).size;
  const story = stories.filter((s) => held.some((t) => t['story'] === s.id)).at(-1)!;
  const day = Math.min(...held.map((t) => t['heard'] as number));
  const def = content.tales.tales.find((t) => t.id === story['tale']);
  return {
    text: taleText(content, story, def?.truth ?? 1),
    why: story['event'] as number,
    day,
    heard,
  };
}

const dateOf = (day: number): string => {
  const c = clockView(day * TICKS_PER_DAY);
  return `${c.monthName} of year ${c.year}`;
};

const tierWords = (g: EntityRow): string =>
  fill(words().tier[g['tier'] as string] ?? '', { school: schoolName(g['school'] as string) });

/** The Taught, Spells and Cast rows of a Gifted gift. */
function workRows(world: WorldState, g: EntityRow, p: EntityRow): GiftRow[] {
  const w = words();
  const b = w.bands;
  const spells = String(g['spells'] ?? '')
    .split('|')
    .filter((x) => x);
  if (!g['taught'] || !spells.length) return [{ band: b['taught']!, text: w.untaught }];
  const names = spells.map((id) => content.abilities.find((a) => a.id === id)?.name ?? id);
  const lesson = g['lesson'] as number;
  const rows: GiftRow[] = [
    {
      band: b['taught']!,
      text: fill(w.taught, { spells: names.join(', ') }),
      why: g['last'] as number,
      ...(lesson > 0 && { note: fill(w.lesson, { n: lesson, of: content.gift.learn.hours }) }),
    },
  ];
  const today = castsToday(content, g, Math.floor(world.tick / TICKS_PER_DAY));
  rows.push({
    band: b['spells']!,
    text: fill(w.spells, today),
    mark: g['school'] as string,
    note: fill(w.rest, { rest: content.gift.cast.rest, ...pronouns(p) }),
  });
  const casts = g['casts'] as number;
  const over = g['over'] as number;
  const text = casts
    ? fill(w.cast, { n: casts }) + (over ? fill(w.over, { n: over, ...pronouns(p) }) : '')
    : w.never;
  const why = (over ? g['overLine'] : g['castLine']) as number;
  rows.push({ band: b['cast']!, text, ...(why > 0 && { why }) });
  return rows;
}

/** The burnt-out step, while they walk that path (6E's frame; the path is on Memories). */
function burntRow(world: WorldState, p: EntityRow): GiftRow[] {
  const path = pathOf(world, p.id);
  if (path?.['path'] !== 'burnt-out') return [];
  const def = content.callings.callings.find((c) => c.id === 'burnt-out');
  const stage = def?.stages[path['stage'] as number]?.id ?? '';
  const w = words();
  const said = fill(w.stages[stage] ?? stage, pronouns(p));
  return [
    { band: w.bands['burnt']!, text: fill(w.burnt, { stage: said }), why: path['line'] as number },
  ];
}

/** The Secret or Known row. */
function knownRow(world: WorldState, p: EntityRow, g: EntityRow): GiftRow {
  const w = words();
  const known = giftKnown(world, p.id);
  const child = grown(world, content, p) ? {} : { note: w.child };
  if (!known)
    return {
      band: w.bands['secret']!,
      text: g['signLine'] ? w.unsaid : w.secret,
      ...(g['signLine'] ? { why: g['signLine'] as number } : {}),
      note: w.secretNote,
    };
  return {
    band: w.bands['known']!,
    text: fill(w.known, { date: dateOf(known.day), tale: known.text }),
    why: known.why,
    note: [fill(w.heard, { n: known.heard }), child.note].filter((x) => x).join(' '),
  };
}

/** The person sheet's gift section and the face's mark; nothing for one with no gift. */
export function giftView(world: WorldState, p: EntityRow): Pick<WalkerView, 'gift'> {
  const g = giftOf(world, p.id);
  if (!g) return {};
  const w = words();
  const school = g['school'] as string;
  if (g['spentLine'])
    return {
      gift: {
        school,
        rows: [
          {
            band: w.bands['gone']!,
            text: fill(w.gone, { school: schoolName(school) }),
            why: g['spentLine'] as number,
          },
          ...burntRow(world, p),
        ],
      },
    };
  if (g['tier'] === 'none') return {};
  if (!isGifted(content, g['tier'] as string)) {
    const text = fill(w.faint, { tier: tierWords(g), knacks: g['knacks'] as number });
    return { gift: { school, rows: [{ band: w.bands['gift']!, text }] } };
  }
  const secret = knownRow(world, p, g);
  const known = secret.band === w.bands['known'];
  const came = w.came[g['why'] as string] ?? w.came[''] ?? '';
  return {
    gift: {
      tag: known ? w.tags.known : w.tags.secret,
      school,
      known,
      rows: [
        {
          band: w.bands['gift']!,
          text: fill(w.power, { tier: tierWords(g), power: g['power'] as number }),
        },
        {
          band: w.bands['came']!,
          text: came,
          ...((g['line'] as number) > 0 && { why: g['line'] as number }),
        },
        ...workRows(world, g, p),
        secret,
        ...burntRow(world, p),
      ],
    },
  };
}

/** The Gifted the valley knows of, for the Strange ways law (V-338 q4): the living Gifted or
 * stronger whose magic a tale tells, oldest gift first; a secret Gifted shows only on their sheet. */
export function knownGifted(world: WorldState): KnownGiftedView {
  const w = words();
  const rows = (world.entities['gift'] ?? []).flatMap((g) => {
    const id = g['person'] as number;
    if (!isGifted(content, g['tier'] as string) || !living(world, id)) return [];
    const known = giftKnown(world, id);
    const p = (world.entities['person'] ?? []).find((r) => r.id === id);
    if (!known || !p) return [];
    const text = fill(w.listRow, {
      name: p['name'] as string,
      tier: tierWords(g),
      tale: known.text,
    });
    return [{ text, why: known.why, school: g['school'] as string }];
  });
  return { head: w.list, rows, note: w.listNote, ...(!rows.length && { none: w.listNone }) };
}
