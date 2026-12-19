// Magic on a tile's page (P7 Slice 9, V-364 q5 and defaults): the stone circle's or standing
// stone's what, raised, near it, lessons and calls, and (for the player alone, Secret until the
// valley knows) the hungry stone's offerings and keeper; a field row the stone blessed; a dead
// beast raised to keep a home, by its door; the still's who, draughts and last brew. Pure reads
// of engine tables and content; every rule is the engine's (GAME-02).
import { content } from '../content/index.ts';
import {
  fieldsOf,
  fieldTiles,
  holyStone,
  houseAt,
  mainOf,
  pathsOf,
  personName,
  recordOf,
  furnitureOf,
  haveOf,
  tableOf,
  list,
  type EntityRow,
  type WorldState,
} from '../engine/index.ts';
import type { MagicSection } from './protocol-people.ts';
import { onDay } from './views.ts';

type Row = MagicSection['rows'][number];

/** "a", "a or b", "a, b or c". */
const orList = (items: readonly string[]): string => list(items).replace(/ and ([^ ]+)$/, ' or $1');

/** Every line of `type` still held in the log (newest last). */
const linesOf = (world: WorldState, type: string) => world.log.filter((e) => e.type === type);

const inside = (w: EntityRow, x: number, y: number): boolean =>
  (w['w'] as number) > 0 &&
  x >= (w['x'] as number) &&
  y >= (w['y'] as number) &&
  x < (w['x'] as number) + (w['w'] as number) &&
  y < (w['y'] as number) + (w['h'] as number);

const STATE: Record<string, string> = {
  building: 'rising',
  done: 'finished',
  ruin: 'thrown down, a ruin',
};

/** What a great work is and how far it stands: "Stone Circle, finished: ring, … laid". */
function whatRow(w: EntityRow): Row {
  const kind = content.works.kinds.find((k) => k.id === w['kind']);
  const stages = (kind?.stages ?? content.works.stages).map((s) => s.name);
  const n = w['state'] === 'done' ? stages.length : (w['stage'] as number);
  const laid = n ? `: ${list(stages.slice(0, n))} laid` : '';
  const state = STATE[w['state'] as string] ?? (w['state'] as string);
  return { name: 'What', text: `${kind?.title ?? 'A great work'}, ${state}${laid}` };
}

/** When the moot chose it and, if finished, when it was. */
function raisedRow(world: WorldState, w: EntityRow): Row {
  const raised = recordOf(world, w['line'] as number);
  const ended = w['state'] === 'done' ? recordOf(world, w['ended'] as number) : undefined;
  const on = raised ? ` on ${onDay(raised.tick)}` : '';
  const done = ended ? `; finished ${onDay(ended.tick)}` : '';
  return {
    name: 'Raised',
    text: `Chosen at the moot${on}${done}`,
    why: (w['ended'] as number) || (w['line'] as number),
  };
}

const counted = (n: number, one: string, many: string, none: string): string =>
  n ? `${n} ${n === 1 ? one : many}` : none;

/** A circle's own rows: what it does near it, its lessons and the valley's calls. */
function circleOnly(world: WorldState): Row[] {
  const c = content.works.circle;
  const trips = linesOf(world, 'circle.trip');
  const calls = tableOf(world, 'skycall');
  const rest = c.rest === 50 ? 'half the rest' : `${c.rest}% of the rest`;
  const lessons = c.lessons === 2 ? 'twice' : `${c.lessons} times`;
  return [
    {
      name: 'Near it',
      text: `Within ${c.near} tiles a Gifted counts ${c.power} stronger, an hour of lessons counts ${lessons} and a cast costs ${rest}`,
    },
    {
      name: 'Lessons',
      text: counted(
        trips.length,
        'day of lessons held here',
        'days of lessons held here',
        'None yet',
      ),
      ...(trips.length && { why: trips.at(-1)!.id }),
    },
    {
      name: 'Calls',
      text: counted(
        calls.length,
        'call on the sky in the valley',
        'calls on the sky in the valley',
        'No rain called yet',
      ),
      ...(calls.length && { why: calls.at(-1)!['line'] as number }),
    },
  ];
}

/** The work's rows: what, raised, and for a circle near it, lessons, calls. */
const circleRows = (world: WorldState, w: EntityRow): Row[] => [
  whatRow(w),
  raisedRow(world, w),
  ...(w['kind'] === 'circle' ? circleOnly(world) : []),
];

/** The hungry stone's heart (Secret until the valley knows its keeper): offerings and keeper. */
function heartSection(world: WorldState, w: EntityRow): MagicSection[] {
  if (holyStone(world, content)?.row.id !== w.id) return [];
  const keepers = pathsOf(world).filter(
    (r) => r['path'] === content.callings.dark.stone.path && !r['ended'],
  );
  const offered = linesOf(world, 'rite.offered').slice(-3);
  if (!keepers.length && !offered.length) return [];
  const known = keepers.some((r) => r['known']);
  const rows: Row[] = offered.map((e) => ({
    name: 'Offered',
    text: `${e.data['what'] as string}, by ${e.data['name'] as string}, ${onDay(e.tick)}: ${e.data['luck'] as string}`,
    why: e.id,
  }));
  if (keepers.length)
    rows.push({
      name: 'Keeper',
      text: `${list(keepers.map((r) => personName(world, r['person'] as number, 'someone')))}${known ? '' : ' (the valley does not know)'}`,
    });
  return [{ head: 'At its heart', tag: known ? 'Known' : 'Secret', rows }];
}

/** A great work's page on any tile of it: the circle or a standing stone. */
function workSections(world: WorldState, x: number, y: number): MagicSection[] {
  const w = (world.entities['bigwork'] ?? []).find(
    (r) =>
      (r['kind'] === 'circle' || r['kind'] === 'stone') &&
      r['state'] !== 'dropped' &&
      inside(r, x, y),
  );
  if (!w) return [];
  return [{ head: w['name'] as string, rows: circleRows(world, w) }, ...heartSection(world, w)];
}

/** A field row the hungry stone blessed for its present sowing (Secret). */
function blessedSections(world: WorldState, x: number, y: number): MagicSection[] {
  const i = y * world.map.width + x;
  const f = fieldsOf(world).find((r) => r['state'] !== 'sent' && fieldTiles(r).includes(i));
  if (!f) return [];
  const b = tableOf(world, 'blessing').find(
    (r) =>
      r['kind'] === 'row' &&
      r['of'] === f.id &&
      r['sown'] === f['sown'] &&
      (r['tiles'] as number[]).includes(i),
  );
  if (!b) return [];
  const e = recordOf(world, b['line'] as number);
  const by = e && 'data' in e ? ` by ${e.data['name'] as string}` : '';
  const more = content.callings.dark.stone.row - 100;
  const text = `This row yields ${more === 25 ? 'a quarter' : `${more}%`} more at this sowing's harvest: an offering left at the stone${by}${e ? `, ${onDay(e.tick)}` : ''}`;
  return [
    { head: 'Blessed', tag: 'Secret', rows: [{ name: 'Blessed', text, why: b['line'] as number }] },
  ];
}

/** A dead beast raised to keep this home, by its door (Secret till the moot hears it). */
function raisedSections(world: WorldState, x: number, y: number): MagicSection[] {
  const h = houseAt(world, x, y);
  if (!h) return [];
  const main = mainOf(world, h);
  const rows = tableOf(world, 'raised').filter(
    (r) => r['kind'] === 'beast' && r['home'] === main.id && (r['until'] as number) > world.tick,
  );
  if (!rows.length) return [];
  const heard = rows.some((r) => r['heard']);
  return [
    {
      head: 'By the door',
      tag: heard ? 'Known' : 'Secret',
      rows: rows.map((r) => {
        const e = recordOf(world, r['line'] as number);
        return {
          name: 'Raised',
          text: `${r['what'] as string} keeps this home till ${onDay(r['until'] as number)}, raised by ${personName(world, r['by'] as number, 'a Gifted')}${e ? ` ${onDay(e.tick)}` : ''}. Nobody near is hurt`,
          why: r['line'] as number,
        };
      }),
    },
  ];
}

/** The still's page: who may work it, draughts in the store, the last brew. */
function stillSection(world: WorldState): MagicSection {
  const s = content.cunning.still;
  const schools = s.schools.map((id) => content.schools.find((x) => x.id === id)?.name ?? id);
  const held = haveOf(world, content, 'draughts');
  const last = linesOf(world, 'still.brewed').at(-1);
  return {
    head: 'The still',
    rows: [
      {
        name: 'Who',
        text: `A taught, grown Gifted of ${orList(schools.map((n) => n.toLowerCase()))}, or a hedge-witch who stayed`,
      },
      { name: 'Draughts', text: `${held} in the store` },
      last
        ? {
            name: 'Last brew',
            text: `${last.data['what'] as string} by ${last.data['name'] as string}, ${onDay(last.tick)}`,
            why: last.id,
          }
        : { name: 'Last brew', text: 'None yet' },
    ],
  };
}

const stillHere = (world: WorldState, x: number, y: number): MagicSection[] => {
  const piece = content.cunning.still.piece;
  const here = furnitureOf(world).some(
    (f) => f['kind'] === piece && f['state'] === 'built' && f['x'] === x && f['y'] === y,
  );
  return here ? [stillSection(world)] : [];
};

/** The tile's magic sections, for the player (Secret ones tagged so); none on most tiles. */
export function tileMagic(world: WorldState, x: number, y: number): { magic?: MagicSection[] } {
  const magic = [
    ...workSections(world, x, y),
    ...blessedSections(world, x, y),
    ...raisedSections(world, x, y),
    ...stillHere(world, x, y),
  ];
  return magic.length ? { magic } : {};
}
