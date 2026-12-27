// A card's plates (Phase 8P Slice 2, V-392): each choice its kind offers, shown only when its
// lever would change something now, with the command that makes it. Every command is a lever the
// game already has (setLaw, setStock, takeAsk with all or half, letStand, setBuild) or the valley hearing a secret
// (hearSecret); none names a person to do a task (V-015, V-041). Say nothing has no command. Each plate states its
// price from the valley's numbers today (`price.ts`, V-430).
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
import { openDens, wallsOrdered } from '../below/index.ts';
import { canPrice, carriersOf, dragonAsks, dragonOf, hasPrice } from '../dragon/index.ts';
import { tableOf } from '../entity/index.ts';
import { buildWantOf, WORK_KIND } from '../build/index.ts';
import { haveOf } from '../goods/index.ts';
import { cairnsOrdered, hostNow } from '../host/index.ts';
import { lawDef, settingOf } from '../law/index.ts';
import { recordOf } from '../log/index.ts';
import { mayHalve } from '../asks/index.ts';
import {
  askFor,
  casesOf,
  factionFor,
  fieldsOf,
  pathFor,
  settingName,
  stepTowards,
} from './fields.ts';
import { heldOf, voiceOf, whoWould } from './price.ts';
import { fillCard, type Fields } from './words.ts';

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

/** A law plate: to its setting, or with `step` one step towards it from where the law stands. */
function lawCommand(a: LeverArgs): Made {
  const { law, to, from, step } = a.plate;
  const next = step ? stepTowards(a.world, a.content, law!, to!) : to!;
  return next ? lawTo(a, law!, next, from) : false;
}

/** An open ask taken up, all of it or half. */
function askCommand({ world, content, plate, e }: LeverArgs): Made {
  const ask = askFor(world, e.id);
  const half = plate.lever === 'half';
  if (ask?.['state'] !== 'open' || (half && !mayHalve(ask))) return false;
  const data = { ask: ask.id, level: content.cards.level, ...(half && { half: 1 }) };
  return { kind: 'takeAsk', data };
}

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

/** The bell for a fire still burning, unless it rings or everyone has come already. */
const bellCommand = ({ world }: LeverArgs): Made =>
  !world.systems['defence']?.['ring'] &&
  tableOf(world, 'blaze').some((b) => b['state'] === 'burning' && !b['bell']) && {
    kind: 'ringBell',
    data: { on: 1 },
  };

/** The Caves order to `to`, unless it stands there or no cave has anything in it. */
const cavesCommand = ({ world, content, plate }: LeverArgs): Made =>
  wallsOrdered(world) !== (plate.to === 'wall') &&
  openDens(world, content).length > 0 && { kind: 'setCaves', data: { order: plate.to! } };

/** The order to raise cairns over the graves of the dead who walk (P8 Slice 7), once. */
const cairnsCommand = ({ world }: LeverArgs): Made =>
  !!hostNow(world) && !cairnsOrdered(world) && { kind: 'cairnGraves', data: {} };

/** A dragon's price laid out (P8 Slice 9), while it waits for one, there is something to give and
 * someone willing to carry it. */
function layCommand({ world, content }: LeverArgs): Made {
  const d = dragonOf(world);
  if (!dragonAsks(d) || !hasPrice(d) || !carriersOf(world, content).willing.length) return false;
  return { kind: 'layPrice', data: {} };
}

/** A price set on a dragon's head, while none stands and the goods are there. */
const bountyCommand = ({ world, content }: LeverArgs): Made =>
  canPrice({ world, content }) && { kind: 'setPrice', data: {} };

/** Said on a card that offers the moot (V-406): a first-time player does not know the word. */
const MOOT = ' The moot is where all the grown-ups meet to talk.';

/** Each lever's command now, or false when it would change nothing. */
const LEVER_COMMANDS: Record<CardLever, (a: LeverArgs) => Made> = {
  law: lawCommand,
  stock: stockCommand,
  ask: askCommand,
  half: askCommand,
  grant: factionCommand,
  stand: factionCommand,
  build: buildCommand,
  secret: secretCommand,
  bell: bellCommand,
  caves: cavesCommand,
  cairns: cairnsCommand,
  lay: layCommand,
  bounty: bountyCommand,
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

/** The words `by` keeps for one of `keys`, the first that has any. */
const wordsFor = (
  by: Readonly<Record<string, string>> | undefined,
  keys: readonly string[],
): string | undefined => keys.map((k) => by?.[k]).find((t) => t !== undefined);

/** What a plate's lever says of itself today: a stock's level and what is held of it; a law's
 * setting, and (only if `text` asks) who would go along with it. */
function leverFields(
  world: WorldState,
  content: EngineContent,
  command: PlateCommand | undefined,
  text: string,
): Fields {
  const { law, setting, good, level } = (command?.data ?? {}) as Record<string, string>;
  if (command?.kind === 'setStock')
    return {
      have: String(heldOf(world, content, good!)),
      level: String(stockCount(content, good!, level!)),
    };
  if (command?.kind !== 'setLaw') return {};
  return {
    law: lawDef(content, law!)?.law ?? law!,
    setting: settingName(content, law!, setting!),
    ...(text.includes('{voice}') && { voice: voiceOf(world, content, setting) }),
    ...(text.includes('{who}') && { who: whoWould(world, content, law!, setting!) }),
  };
}

/** The card kind `def` raised by line `e`: its words and the plates that would change something. */
export function wordsOf(
  world: WorldState,
  content: EngineContent,
  def: CardKindDef,
  e: SimEvent,
  fields: Fields = fieldsOf(world, content, e, def),
): CardWords {
  const cases = casesOf(world, content, e);
  const plates: Plate[] = [];
  for (const plate of def.plates) {
    if (plate.cases && !plate.cases.some((c) => cases.includes(c))) continue;
    const command = commandOf(world, content, plate, e);
    if (command === false) continue;
    // Words kept for the setting a step lands on, else for the card's case.
    const to = command?.kind === 'setLaw' ? [String(command.data['setting'])] : [];
    const cost = wordsFor(plate.for, [...to, ...cases]) ?? plate.cost;
    const all = { ...fields, ...leverFields(world, content, command, cost) };
    plates.push({
      id: plate.id,
      name: fillCard(plate.name, all),
      cost: fillCard(cost, all).trim(),
      ...(command && { command }),
    });
  }
  return {
    kind: def.id,
    kicker: def.kicker,
    title: fillCard(wordsFor(def.titles, cases) ?? def.title, fields),
    body: fillCard(def.body, fields) + (plates.some(hears) ? MOOT : ''),
    plates,
  };
}

/** Whether any plate but Say nothing would act. */
export const hasChoice = (w: CardWords): boolean => w.plates.some((p) => p.command);

export type { EntityRow };
