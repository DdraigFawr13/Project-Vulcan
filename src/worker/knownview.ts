// What the valley is known for, on the town page (6U Slice 8, V-290 q1): the page takes the
// valley's name once it has one, and opens with a Known for block: each lean known (since when and
// the bar it passed), failing, open (the land that opened it) or gone ("once known"), each with
// why?. A pure read of the lean table; every word is content (leans.json) or the engine's line.
import { content } from '../content/index.ts';
import { townNamed, type EntityRow, type WorldState } from '../engine/index.ts';
import type { KnownView } from './protocol-town.ts';
import { dayOf, filled, tickOf } from './when.ts';

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const ORDER = ['known', 'failing', 'open', 'gone'] as const;

/** One lean's row. */
function leanRow(world: WorldState, r: EntityRow): KnownView['leans'][number] | undefined {
  const def = content.leans.kinds.find((k) => k.id === r['kind']);
  if (!def) return undefined;
  const state = r['state'] as string;
  const word = def.word.replace('{what}', (r['what'] as string) || def.name);
  const since = (id: number, how: string): string => {
    const t = tickOf(world, id);
    return t === undefined ? how : `${how} since ${dayOf(t)}`;
  };
  if (state === 'gone') {
    const once = (r['once'] as number) > 0;
    const when = since(r['gone'] as number, once ? 'once known, gone' : 'gone');
    return { word, state, when, note: '', why: r['gone'] as number };
  }
  if (state === 'failing') {
    const when = since(r['fail'] as number, r['known'] ? 'known, failing' : 'failing');
    return { word, state, when, note: '', why: r['fail'] as number };
  }
  if (state === 'open' || !r['known']) {
    const land = filled(def.opens.words, { ...r, n: r['at'], reach: def.opens.reach }) ?? '';
    const note = land ? `${cap(land)}.` : 'The land opened it.';
    return {
      word,
      state: 'open',
      when: since(r['line'] as number, 'open'),
      note,
      why: r['line'] as number,
    };
  }
  // The spring's tally is a share of the living (lean `carryWord` words it the same way).
  const of = r['of'] as number;
  const n = of ? Math.round(((r['got'] as number) * of) / 100) : r['got'];
  const got = filled(def.known.words.replace(' this year', ''), { n, living: of }) ?? '';
  const share = def.known.count.startsWith('tale:');
  const bar = `the bar of ${def.known.bar}${share ? ' in every hundred of the living' : ' a year'}`;
  const note = got ? `${cap(got)}, past ${bar}.` : `Past ${bar}.`;
  return {
    word,
    state: 'known',
    when: since(r['known'] as number, 'known'),
    note,
    why: r['known'] as number,
  };
}

/** The town page's title and its Known for block. */
export function knownView(world: WorldState): KnownView {
  const named = townNamed(world);
  const leans = (world.entities['lean'] ?? [])
    .flatMap((r) => leanRow(world, r) ?? [])
    .sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
  const known = (world.entities['lean'] ?? []).filter(
    (r) => r['known'] && (r['state'] === 'known' || r['state'] === 'failing'),
  ).length;
  return {
    ...(named && { name: named.name }),
    aside: `${known ? `Known for ${known === 1 ? 'one thing' : `${known} things`} down the road` : 'Known for nothing yet down the road'}. At most ${content.leans.keep} are known at once, by what the valley makes and sells; you never choose them.`,
    leans,
  };
}
