// The player's own orders in plain words (V-402), for the ledger line every order leaves: the root
// of a "why?" chain reads "You set the work-hours law to Long days.", not the command's kind. The
// line holds only the order's number, so its details are read from the world's command log, which
// saves carry: old saves read as well as new ones.
import { content } from '../content/index.ts';
import { entityOf, sheetDef, type SimEvent, type WorldState } from '../engine/index.ts';

type Data = Readonly<Record<string, unknown>>;

const levelWord = (level: unknown): string | undefined =>
  content.work.priority.words[Number(level) - 1];

function lawWords(d: Data): string | undefined {
  const law = content.laws.laws.find((l) => l.id === d['law']);
  const s = law?.settings.find((x) => x.id === d['setting']);
  return law && s && `You set the ${law.law} to ${s.name}.`;
}

function stockWords(d: Data): string | undefined {
  const good = content.work.stock.find((s) => s.good === d['good']);
  const level = good?.levels.find((l) => l.id === d['level']);
  return good && level && `You asked for ${level.word} ${good.name} in the store.`;
}

function buildWords(d: Data): string | undefined {
  const word = levelWord(d['level']);
  return word && `You put ${sheetDef(content, String(d['kind'])).name} ${word}.`;
}

function cavesWords(d: Data): string | undefined {
  const to = content.below.row.settings.find((s) => s.id === d['order']);
  return to && `You set the caves to ${to.name}.`;
}

function priorityWords(d: Data, world: WorldState): string | undefined {
  const name = entityOf(world, 'person', Number(d['person']))?.['name'] as string | undefined;
  const job = content.jobs.find((j) => j.id === d['job'])?.name.toLowerCase();
  const word = levelWord(d['level']);
  return name && job && word ? `You put ${job} ${word} for ${name}.` : undefined;
}

/** Each order in words; one whose details are not known falls back on `PLAIN`. */
const WORDS: Readonly<Record<string, (d: Data, world: WorldState) => string | undefined>> = {
  setLaw: lawWords,
  setStock: stockWords,
  setBuild: buildWords,
  setPriority: priorityWords,
  setCaves: cavesWords,
  ringBell: (d) => (d['on'] === 0 ? 'You called off the alarm.' : 'You rang the bell.'),
};

const PLAIN: Readonly<Record<string, string>> = {
  setLaw: 'You changed a law.',
  setStock: 'You changed what the store should hold.',
  setBuild: 'You changed what to build first.',
  setPriority: 'You changed what someone puts first.',
  cairnGraves: 'You asked for cairns over the graves the dead rose from.',
  setCaves: 'You sent the miners word about the caves.',
  ringBell: 'You sent word about the bell.',
  sendBack: 'You sent a plan back.',
  sendBackShaft: 'You sent the shaft plan back.',
  sendBackWork: 'You sent the great work back.',
  setSafe: 'You chose where people go when the bell rings.',
  letStand: 'You let the law stand against a petition.',
  takeAsk: 'You took up an ask.',
  passAsk: 'You let an ask pass.',
  chooseCard: 'You answered the moot.',
  layPrice: 'You asked for the dragon’s price to be laid out.',
  setPrice: 'You asked for a price on the dragon’s head.',
  hearSecret: 'You let the moot hear a secret.',
};

/** A `command.applied` line's words, or a refused order's; undefined for any other line. */
export function orderWords(world: WorldState | undefined, e: SimEvent): string | undefined {
  if (e.type === 'command.refused') return `Your order came to nothing: ${e.data['reason']}.`;
  if (e.type !== 'command.applied') return undefined;
  const kind = String(e.data['kind']);
  // Newest first: a "why?" is mostly asked of a late order.
  const order = world?.commandLog.findLast((c) => c.seq === e.data['seq']);
  const own = world && order && Object.hasOwn(WORDS, kind) && WORDS[kind]!(order.data ?? {}, world);
  return own || PLAIN[kind] || 'You gave an order.';
}
