// What the dark paths' laws did, for the Laws sheet (6E Slice 5, V-263): the Punishment and
// Killing laws' hearings at the moot this year (engine defy `heardOf`) with their last three
// lines, and the Strange ways law's list of who keeps strange ways in the valley: those on its
// paths (callings.json `dark.strange`), the hermits in their cells and anyone named a witch and
// watched. Words only; a pure read of the world.
import { content } from '../content/index.ts';
import {
  findEvent,
  heardOf,
  openPaths,
  personName,
  personOf,
  settingOf,
  tableOf,
  TICKS_PER_DAY,
  type Heard,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { pathDef } from './darkview.ts';
import type { RuledLawView } from './protocol-law.ts';
import type { LedgerLine } from './protocol.ts';

type Line = (e: SimEvent | Stub) => LedgerLine;

/** The Strange ways law's id (engine dark `ways.ts`). */
export const STRANGE_WAYS = 'strange-ways';

/** How each way a hearing ends is counted in the tally. */
const HOW: Record<Heard, string> = {
  done: 'carried out',
  undone: 'nobody there would carry out',
  fled: 'ran first',
  woods: 'out in the woods',
  spared: 'cast out, as too few would hang them',
};

/** "This year: 12 heard. 8 carried out; 4 nobody there would carry out." */
function tally(counts: Record<Heard, number>): string {
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!all) return 'Nobody has been heard at the moot under it this year.';
  const parts = (Object.keys(HOW) as Heard[]).filter((h) => counts[h]);
  return `This year: ${all} heard. ${parts.map((h) => `${counts[h]} ${HOW[h]}`).join('; ')}.`;
}

/** The hearings under `law`, for the Punishment and Killing laws. */
export function heardView(
  world: WorldState,
  law: string,
  line?: Line,
): NonNullable<RuledLawView['heard']> {
  const { counts, lines } = heardOf(world, content.calendar, law);
  const whole = lines
    .map((id) => findEvent(world.log, id) ?? findEvent(world.stubs, id))
    .filter((e): e is SimEvent => !!e && 'causes' in e);
  return { tally: tally(counts), lines: line ? whole.map(line) : [] };
}

/** Someone named a witch and watched (dark `watched#<person>` within `accuse.watch` days), while
 * the law is at Watch and they are still in the valley. */
function watchedRows(world: WorldState): { text: string; why: number }[] {
  const state = world.systems['dark'] ?? {};
  if (settingOf(world, content, STRANGE_WAYS).id !== 'watch') return [];
  const span = content.callings.dark.accuse.watch * TICKS_PER_DAY;
  return Object.entries(state)
    .filter(([k, at]) => k.startsWith('watched#') && world.tick - at < span)
    .map(([k]) => Number(k.slice('watched#'.length)))
    .filter((id) => personOf(world, id)?.['status'] === 'alive')
    .sort((a, b) => a - b)
    .map((id) => {
      const said = world.log.findLast((e) => e.type === 'dark.accused' && e.actors[0] === id);
      const name = personName(world, id, 'someone');
      return { text: `${name} was named a witch at the moot, and is watched.`, why: said?.id ?? 0 };
    });
}

/** Who keeps strange ways in the valley, for the Strange ways law. */
export function strangeView(world: WorldState): NonNullable<RuledLawView['strange']> {
  const paths = openPaths(world)
    .filter((r) => content.callings.dark.strange.includes(r['path'] as string))
    .map((r) => {
      const def = pathDef(r);
      const sign = def.stages[r['stage'] as number]?.sign ?? '';
      const name = personName(world, r['person'] as number, 'someone');
      const known = r['known'] ? 'Known' : 'Secret';
      return {
        person: r['person'] as number,
        text: `${name}, ${def.name}: ${sign}. ${known}.`,
        why: r['line'] as number,
      };
    });
  // A hermit on a path of strange ways is listed once, by the path.
  const walking = new Set(paths.map((r) => r.person));
  const cells = tableOf(world, 'cell')
    .filter((c) => !c['ended'] && !walking.has(c['person'] as number))
    .map((c) => {
      const name = personName(world, c['person'] as number, 'someone');
      return c['built']
        ? { text: `${name} lives apart in a cell in the ${c['where'] as string}.`, why: c['built'] }
        : { text: `${name} means to live apart, in the ${c['where'] as string}.`, why: c['line'] };
    }) as { text: string; why: number }[];
  const rows = [...paths.map(({ text, why }) => ({ text, why })), ...cells, ...watchedRows(world)];
  return rows.length ? { rows } : { rows, none: 'Nobody keeps strange ways in the valley now.' };
}
