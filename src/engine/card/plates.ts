// A card's plates (Phase 8P Slice 2, V-392): each choice its kind offers, shown only when its
// lever would change something now, with the command that makes it. Every command is a lever the
// game already has (setLaw, setStock, takeAsk, letStand, setBuild) or the valley hearing a secret
// (hearSecret); none names a person to do a task (V-015, V-041). Say nothing has no command.
import type {
  CardKindDef,
  CardLever,
  CardPlateDef,
  EngineContent,
  EntityRow,
  EventData,
  SimEvent,
  WorldState,
} from '../core/index.ts';
import { tableOf } from '../entity/index.ts';
import { buildWantOf, WORK_KIND } from '../build/index.ts';
import { haveOf } from '../goods/index.ts';
import { settingOf } from '../law/index.ts';
import { recordOf } from '../log/index.ts';
import {
  askFor,
  factionFor,
  fieldsOf,
  fillCard,
  pathFor,
  troubleAsk,
  type Fields,
} from './fields.ts';

export interface PlateCommand {
  kind: string;
  data: EventData;
}

export interface Plate {
  id: string;
  name: string;
  cost: string;
  /** The lever; none for Say nothing. */
  command?: PlateCommand;
}

export interface CardWords {
  kind: string;
  kicker: string;
  title: string;
  body: string;
  plates: Plate[];
}

const stockCount = (content: EngineContent, good: string, level: string): number =>
  content.work.stock.find((s) => s.good === good)?.levels.find((l) => l.id === level)?.count ?? 0;

const stockLevel = (world: WorldState, good: string): string =>
  (tableOf(world, 'stock').find((s) => s['good'] === good)?.['level'] as string | undefined) ?? '';

interface LeverArgs {
  world: WorldState;
  content: EngineContent;
  plate: CardPlateDef;
  e: SimEvent;
}
type Made = PlateCommand | false;

const lawTo = (a: LeverArgs, id: string, to: string, from?: readonly string[]): Made => {
  const now = settingOf(a.world, a.content, id).id;
  if (now === to || (from && !from.includes(now))) return false;
  return { kind: 'setLaw', data: { law: id, setting: to } };
};

function stockCommand({ world, content, plate }: LeverArgs): Made {
  const good = plate.good!;
  if (stockLevel(world, good) === plate.to) return false;
  if (plate.under && haveOf(world, content, good) >= stockCount(content, good, plate.under))
    return false;
  return { kind: 'setStock', data: { good, level: plate.to! } };
}

function factionCommand(a: LeverArgs): Made {
  const f = factionFor(a.world, a.e.id);
  if (f?.['state'] !== 'open') return false;
  return a.plate.lever === 'stand'
    ? { kind: 'letStand', data: { faction: f.id } }
    : lawTo(a, f['law'] as string, f['asks'] as string);
}

function buildCommand({ world, content, plate }: LeverArgs): Made {
  const live = tableOf(world, 'bigwork').some(
    (b) => b['state'] === 'chosen' || b['state'] === 'building',
  );
  if (!live || buildWantOf(world, content, WORK_KIND).level === plate.level) return false;
  return { kind: 'setBuild', data: { kind: WORK_KIND, level: plate.level! } };
}

/** Whether dark path `row` is still a secret the moot could hear: not known, not ended, its
 * `<path>-seen` tale exists, and no card has had it heard already. */
export function secretOpen(world: WorldState, content: EngineContent, row: EntityRow): boolean {
  const tale = `${row['path'] as string}-seen`;
  if (row['known'] || row['ended'] || !content.tales.tales.some((t) => t.id === tale)) return false;
  return !tableOf(world, 'story').some(
    (s) =>
      s['tale'] === tale &&
      s['about'] === row['person'] &&
      recordOf(world, s['event'] as number)?.type === 'card.heard',
  );
}

function secretCommand({ world, content, e }: LeverArgs): Made {
  const row = pathFor(world, e.id);
  if (!row || !secretOpen(world, content, row)) return false;
  return { kind: 'hearSecret', data: { path: row.id } };
}

/** Said on a card that offers the moot (V-406): a first-time player does not know the word. */
const MOOT = ' The moot is where all the grown-ups meet to talk.';

/** Each lever's command now, or false when it would change nothing. */
const LEVER_COMMANDS: Record<CardLever, (a: LeverArgs) => Made> = {
  law: (a) => lawTo(a, a.plate.law!, a.plate.to!, a.plate.from),
  stock: stockCommand,
  ask: ({ world, content, e }) => {
    const ask = askFor(world, e.id);
    if (ask?.['state'] !== 'open') return false;
    return { kind: 'takeAsk', data: { ask: ask.id, level: content.cards.level } };
  },
  grant: factionCommand,
  stand: factionCommand,
  build: buildCommand,
  trouble: (a) => {
    const t = a.plate.trouble
      ? troubleAsk(a.world, a.content, { id: a.plate.trouble })
      : troubleAsk(a.world, a.content, { name: String(a.e.data['trouble'] ?? '') });
    return t ? lawTo(a, t.law, t.to) : false;
  },
  secret: secretCommand,
};

/** The command a plate makes now, or undefined when it would change nothing (or is Say nothing). */
function commandOf(
  world: WorldState,
  content: EngineContent,
  plate: CardPlateDef,
  e: SimEvent,
): PlateCommand | undefined | false {
  return plate.lever ? LEVER_COMMANDS[plate.lever]({ world, content, plate, e }) : undefined;
}

const hears = (p: Plate): boolean => p.command?.kind === 'hearSecret';

/** The path a card is about, for plates limited to some paths. */
const pathOf = (world: WorldState, e: SimEvent): string =>
  (pathFor(world, e.id)?.['path'] as string | undefined) ?? '';

/** The card kind `def` raised by line `e`: its words and the plates that would change something. */
export function wordsOf(
  world: WorldState,
  content: EngineContent,
  def: CardKindDef,
  e: SimEvent,
  fields: Fields = fieldsOf(world, content, e, def),
): CardWords {
  const path = pathOf(world, e);
  const plates: Plate[] = [];
  for (const plate of def.plates) {
    if (plate.paths && !plate.paths.includes(path)) continue;
    const command = commandOf(world, content, plate, e);
    if (command === false) continue;
    const cost = plate.for?.[path] ?? plate.cost;
    plates.push({
      id: plate.id,
      name: fillCard(plate.name, fields),
      cost: fillCard(cost, fields),
      ...(command && { command }),
    });
  }
  return {
    kind: def.id,
    kicker: def.kicker,
    title: fillCard(def.titles?.[path] ?? def.title, fields),
    body: fillCard(def.body, fields) + (plates.some(hears) ? MOOT : ''),
    plates,
  };
}

/** Whether any plate but Say nothing would act. */
export const hasChoice = (w: CardWords): boolean => w.plates.some((p) => p.command);

export type { EntityRow };
