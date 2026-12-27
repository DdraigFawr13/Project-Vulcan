// A danger's page (P8 Slice 10, V-440): one shape for every kind, grown from the raiders' page.
// While it lasts: what they are doing, what they want and why, then "What we can do"; once it is
// over: what was lost, who stood and who did not, their hurt, what else, and what might have
// helped. Id 0 is the list the Valley page opens: what stands now, who keeps arms, and every danger
// past with its end. Pure reads of the engine's history (danger `dangerTold` keeps the words).
import { content } from '../content/index.ts';
import {
  alive,
  breachNow,
  burningNow,
  dangersNow,
  dangersOf,
  dayMonth,
  denOf,
  entityOf,
  grown,
  hostNow,
  inMilitia,
  list,
  liveCamp,
  clockAt,
  postsOf,
  recordOf,
  settingOf,
  toldOf,
  walkersOfHost,
  type EntityRow,
  type SimEvent,
  type Stub,
  type WorldState,
} from '../engine/index.ts';
import { factsOf, leversOf } from './dangerlevers.ts';
import { cap, nowOf, pastDangers, pastOf } from './dangerview.ts';
import { dragonPage } from './dragonview.ts';
import type { LedgerLine } from './protocol.ts';
import type { DangerPage, DangerRow } from './protocol-danger.ts';
import { raidPage } from './raidview.ts';
import { clockView } from './views.ts';
import { plural } from './words.ts';

type LineOf = (e: SimEvent | Stub) => LedgerLine;
type Row = DangerPage['rows'][number];
type Data = Readonly<Record<string, unknown>>;

/** The lines a page shows. */
const LINES = 6;

const text = (data: Data | undefined, key: string): string => String(data?.[key] ?? '').trim();

/** The values of the last line of `type` told of `d`. */
function last(world: WorldState, d: EntityRow, type: string): Data | undefined {
  const t = toldOf(world, d).findLast((r) => r['type'] === type);
  return t && (JSON.parse(t['data'] as string) as Data);
}

const says = (world: WorldState, d: EntityRow, type: string): string[] =>
  toldOf(world, d)
    .filter((t) => t['type'] === type)
    .map((t) => t['text'] as string);

/** A row, unless there is nothing to say. */
const row = (name: string, words: string, why?: number): Row[] =>
  words ? [{ name, text: cap(words), ...(why && { why }) }] : [];

const names = (world: WorldState, ids: unknown): string =>
  list((ids as number[]).map((id) => entityOf(world, 'person', id)!['name'] as string));

/** How it began, in its first line's words. */
const began = (world: WorldState, d: EntityRow): Row[] =>
  row('How it began', (toldOf(world, d)[0]?.['text'] as string) ?? '', d['line'] as number);

type Tells = (world: WorldState, d: EntityRow, lineOf: LineOf) => Row[];

/** While it lasts: what it is doing, and why. */
const DURING: Readonly<Record<string, Tells>> = {
  // The Tribute law is a row of "What we can do".
  raid: (world, d, lineOf) =>
    (raidPage(world, d['of'] as number, lineOf)?.rows ?? []).filter(
      (r) => r.name !== 'Tribute law',
    ),
  dragon: (world, d, lineOf) =>
    (dragonPage(world, d['of'] as number, lineOf)?.rows ?? []).map(([name, words]) => ({
      ...{ name, text: words },
    })),
  fire: (world, d) => {
    const fire = burningNow(world).filter((b) => b['blaze'] === d['of']);
    const hands = (world.entities['bucket'] ?? []).filter((b) => b['blaze'] === d['of']).length;
    const now = `${plural(fire.length, 'thing')} on fire, ${hands ? plural(hands, 'pair') + ' of hands' : 'nobody yet'} fighting it`;
    return [...row('Doing now', now), ...began(world, d)];
  },
  outbreak: (world, d) => {
    const o = entityOf(world, 'outbreak', d['of'] as number)!;
    const [cases, dead] = [o['cases'] as number[], o['dead'] as number[]];
    return [
      ...row('Fell ill', `${cases.length} so far: ${names(world, cases)}`),
      ...row('Died of it', dead.length ? names(world, dead) : 'Nobody'),
      ...began(world, d),
    ];
  },
  famine: (world, d) => {
    const f = entityOf(world, 'famine', d['of'] as number)!;
    const [dead, left] = [f['dead'] as number[], f['left'] as number[]];
    return [
      ...row('Died of hunger', dead.length ? names(world, dead) : 'Nobody'),
      ...row('Left for kin', left.length ? names(world, left) : 'Nobody'),
      ...began(world, d),
    ];
  },
  below: (world, d) => {
    const breach = breachNow(world)!;
    const level = denOf(world, breach)['z'] as number;
    const goal = content.below.words[breach['goal'] as string];
    const now = d['hot'] ? `Up among us, hungry${goal ? `, making for ${goal}` : ''}` : '';
    return [
      ...row('Doing now', now || `In a cave on level ${level}. They may come up by night`),
      ...began(world, d),
    ];
  },
  dead: (world, d) => {
    const walking = walkersOfHost(world, hostNow(world)!).filter((w) => w['state'] === 'in');
    const who = list(walking.map((w) => w['name'] as string));
    return [
      ...row('Doing now', who ? `Walking: ${who}` : 'In their graves till dusk'),
      ...began(world, d),
    ];
  },
  wolves: (world, d) => began(world, d),
};

/** What the fight's line says of who stood, and of the blows. */
function fought(world: WorldState, d: EntityRow, type: string): Row[] {
  const f = last(world, d, type);
  return f ? [...row('Who stood', text(f, 'told')), ...row('The fight', text(f, 'fight'))] : [];
}

const dead = (world: WorldState, d: EntityRow): Row[] =>
  row('Died of it', says(world, d, 'health.died').join(' '));

/** Once it is over: what came of it. */
const AFTER: Readonly<Record<string, Tells>> = {
  raid: (world, d) => {
    const took = last(world, d, 'raid.took');
    const paid = last(world, d, 'raid.paid');
    const stood = fought(world, d, 'raid.fought');
    const theirs = [last(world, d, 'raid.tended'), last(world, d, 'raid.buried')];
    const hurt = [
      theirs[0] ? `${text(theirs[0], 'names')}, tended here till they can walk home` : '',
      theirs[1] ? `${text(theirs[1], 'name')} died of it, and is buried here` : '',
    ];
    const nobody = took ? `Nobody. ${text(took, 'ran')}` : '';
    return [
      ...(paid && !took ? row('What we paid', text(paid, 'goods')) : []),
      ...(took ? row('What was lost', text(took, 'goods')) : paid ? [] : row(...NOTHING)),
      ...(stood.length ? stood : row('Who stood', nobody)),
      ...row('Their hurt', hurt.filter((h) => h).join('. ')),
      ...dead(world, d),
      ...row('And', [...says(world, d, 'raid.drove'), ...says(world, d, 'blaze.began')].join(' ')),
    ];
  },
  fire: (world, d) => {
    const out = last(world, d, 'blaze.out');
    return [
      ...row('What was lost', text(out, 'burned') + String(out?.['goods'] ?? '')),
      ...row('Who fought it', text(out, 'fought')),
      ...row('Homeless', text(out, 'homeless')),
      ...dead(world, d),
      ...began(world, d),
    ];
  },
  wolves: (world, d) => [
    ...row('What they did', says(world, d, 'wild.attacked').join(' ')),
    ...row(
      'Their hurt',
      [...says(world, d, 'wild.predatorWounded'), ...says(world, d, 'wild.predatorKilled')].join(
        ' ',
      ),
    ),
    ...dead(world, d),
  ],
  outbreak: (world, d) => {
    const o = last(world, d, 'outbreak.over');
    return [...row('Who fell ill', text(o, 'fell')), ...row('Died of it', text(o, 'died'))];
  },
  famine: (world, d) => {
    const f = last(world, d, 'famine.over');
    return [
      ...row('How long', `${text(f, 'days')} days`),
      ...row('What it took', text(f, 'died') + String(f?.['went'] ?? '')),
    ];
  },
  below: (world, d) => {
    const fed = toldOf(world, d)
      .filter((t) => t['type'] === 'below.fed')
      .map((t) => text(JSON.parse(t['data'] as string) as Data, 'goods'));
    return [
      ...(fed.length ? row('What was lost', list(fed)) : row(...NOTHING)),
      ...fought(world, d, 'below.fought'),
      ...dead(world, d),
      ...row('How it ended', endText(world, d)),
    ];
  },
  dead: (world, d) => {
    const stood = fought(world, d, 'host.fought');
    return [
      ...(stood.length ? stood : row('Who stood', says(world, d, 'host.unmet').at(-1) ?? '')),
      ...dead(world, d),
      ...row('How it ended', endText(world, d)),
    ];
  },
  dragon: (world, d) => [
    // Driven off by magic, it has no line but its fight's.
    ...row(
      'What came of it',
      endType(world, d) === 'dragon.fought' ? 'It was driven off, unhurt' : endText(world, d),
    ),
    ...fought(world, d, 'dragon.fought'),
    ...dead(world, d),
    ...row('And', says(world, d, 'blaze.began').join(' ')),
  ],
};

const NOTHING = ['What was lost', 'Nothing'] as const;

/** The words of the line that ended it. */
const endText = (world: WorldState, d: EntityRow): string =>
  (toldOf(world, d).find((t) => t['line'] === d['end'])?.['text'] as string) ?? '';

const endType = (world: WorldState, d: EntityRow): string =>
  toldOf(world, d).find((t) => t['line'] === d['end'])?.['type'] as string;

const nothing = (goods: string) => !goods || goods === content.raids.words['nothing'];

/** Whether a line told of a danger tells of a loss, by its type and the values that filled it. */
const COST: Readonly<Record<string, (data: Data) => boolean>> = {
  'health.died': () => true,
  'raid.paid': () => true,
  'raid.drove': () => true,
  'raid.took': (e) => !nothing(text(e, 'goods')),
  'blaze.out': (e) => text(e, 'burned') !== content.blaze.words['burnedNone'] || !!text(e, 'goods'),
  'below.fed': (e) => !nothing(text(e, 'goods')),
  'dragon.paid': () => true,
  'dragon.took': (e) => text(e, 'took') !== content.dragon.words['tookNone'],
  'wild.attacked': (e) => !!text(e, 'bitten'),
  'outbreak.over': () => true,
  'famine.over': () => true,
};

/** Whether the valley lost by it, so that something might have helped. */
const lost = (world: WorldState, d: EntityRow): boolean =>
  toldOf(world, d).some((t) =>
    COST[t['type'] as string]?.(JSON.parse(t['data'] as string) as Data),
  );

const date = (tick: number): string =>
  `${dayMonth(content.calendar, tick)}, Year ${clockAt(tick, content.calendar).year}`;

/** The lines told of it, newest first; one whose day is sealed keeps its words here. */
function linesOf(world: WorldState, d: EntityRow, lineOf: LineOf): LedgerLine[] {
  return toldOf(world, d)
    .slice(-LINES)
    .reverse()
    .map((t) => {
      const e = recordOf(world, t['line'] as number);
      if (e && 'causes' in e) return lineOf(e);
      const [id, tick] = [t['line'] as number, t['tick'] as number];
      const words = { type: t['type'] as string, text: t['text'] as string };
      return { id, tick, ...words, causes: [], why: false, clock: clockView(tick) };
    });
}

function pageOver(world: WorldState, d: EntityRow, lineOf: LineOf): DangerPage {
  const [from, to] = [date(d['at'] as number), date(d['over'] as number)];
  const gone = toldOf(world, d).length === 0;
  const can = lost(world, d) ? factsOf(world, d) : [];
  return {
    ...{ id: d.id, title: cap(pastOf(d)), over: true },
    who: from === to ? `Over, ${to}.` : `Over: ${from} to ${to}.`,
    rows: gone
      ? row('What came of it', 'Too long ago for the ledger to say')
      : AFTER[d['kind'] as string]!(world, d, lineOf),
    head: 'What might have helped',
    can,
    ...(!can.length && {
      none: gone
        ? 'Nobody remembers.'
        : lost(world, d)
          ? 'No law or order of ours that day would have changed it.'
          : 'Nothing was needed: we came through it.',
    }),
    lines: linesOf(world, d, lineOf),
  };
}

/** A danger that lasts, as a row that opens its page. */
function nowRow(world: WorldState, d: EntityRow): DangerRow {
  const { what, when } = nowOf(world, d);
  const since = `Since ${date(d['at'] as number)}.`;
  return { name: what, ...(when && { now: cap(when) }), text: since, tap: { danger: d.id } };
}

function pageNow(world: WorldState, d: EntityRow, lineOf: LineOf): DangerPage {
  const { what, when } = nowOf(world, d);
  const can = leversOf(world, d);
  const also = dangersNow(world).filter((o) => o.id !== d.id);
  return {
    ...{
      id: d.id,
      title: what,
      who: [`Since ${date(d['at'] as number)}`, when].filter((w) => w).join(' · '),
    },
    ...((d['x'] as number) >= 0 && { at: { x: d['x'] as number, y: d['y'] as number } }),
    rows: DURING[d['kind'] as string]!(world, d, lineOf),
    head: 'What we can do',
    can,
    ...(!can.length && { none: 'Nothing now but wait.' }),
    ...(also.length && { also: also.map((o) => nowRow(world, o)) }),
    lines: linesOf(world, d, lineOf),
  };
}

/** Who keeps arms, and what stands to keep the valley. */
function guardRows(world: WorldState): Row[] {
  const folk = alive(world).filter((p) => grown(world, content, p));
  const arms = folk.filter((p) => inMilitia(world, content, p)).map((p) => p['name'] as string);
  const law = settingOf(world, content, 'militia').name;
  const works = content.fight.defence.works
    .map((kind) => {
      const n = postsOf(world, kind).filter((f) => f['state'] === 'built').length;
      const name =
        content.buildings.furniture.kinds.find((f) => f.id === kind)?.name.toLowerCase() ?? kind;
      return n ? plural(n, name) : '';
    })
    .filter((w) => w);
  const camp = liveCamp(world);
  const outlaws = camp?.['known'] ? `Camped in the ${camp['where'] as string}` : '';
  return [
    ...row('Keep arms', `${arms.length ? list(arms) : 'Nobody'}. The Militia law: ${law}`),
    ...row('Defences', works.length ? list(works) : 'None built'),
    ...row('Outlaws', outlaws),
  ];
}

/** Every danger past, with its end. */
function pastRow(world: WorldState, d: EntityRow): DangerRow {
  const first = toldOf(world, d).length
    ? AFTER[d['kind'] as string]!(world, d, () => undefined!)[0]
    : undefined;
  const end = first ? ` ${first.name}: ${first.text}` : '';
  return {
    name: cap(pastOf(d)),
    text: `${date(d['over'] as number)}.${end}`,
    tap: { danger: d.id },
  };
}

function listPage(world: WorldState): DangerPage {
  const now = dangersNow(world);
  const past = pastDangers(world);
  return {
    ...{ id: 0, title: 'Dangers', who: 'What threatens the valley, and what has.' },
    rows: [...(now.length ? [] : row('Now', 'Nothing that we know of')), ...guardRows(world)],
    head: now.length ? 'Now, and past' : 'Past',
    can: [...now.map((d) => nowRow(world, d)), ...past.map((d) => pastRow(world, d))],
    ...(!now.length && !past.length && { none: 'None yet.' }),
    lines: [],
  };
}

/** The page of danger `id`, or the list of them all. */
export function dangerPage(world: WorldState, id: number, lineOf: LineOf): DangerPage {
  const d = dangersOf(world).find((r) => r.id === id);
  if (!d) return listPage(world);
  return d['over'] ? pageOver(world, d, lineOf) : pageNow(world, d, lineOf);
}
