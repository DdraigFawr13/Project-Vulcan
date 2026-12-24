// The valley's purpose for the page (Phase 8P Slice 5, V-418): the founders' card on the first
// morning, the promise and the aim on the Moot, the aims a season's recap opens with, and the words
// that warn before a setting breaks the promise. A pure read of the world.
import { content } from '../content/index.ts';
import {
  aimNow,
  aimOffers,
  clockAt,
  promiseCard,
  promiseNow,
  wouldBreak,
  type WorldState,
} from '../engine/index.ts';
import type { PurposeView } from './protocol-purpose.ts';
import type { CardView } from './protocol-time.ts';

/** The card's id: no row of the world has it, and -1 is the page's "none folded". */
const PROMISE = 0;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** What the founders ask on the first morning, as a decision card. */
export function promiseAsked(w: WorldState): CardView | undefined {
  const card = promiseCard(w, content);
  if (!card) return undefined;
  const { kicker, title, body, lines, plates, none } = card;
  return {
    ...{ id: PROMISE, kind: 'promise', kicker, title, body, line: lines[0] ?? w.begunEvent },
    plates: [
      ...plates.map((p) => ({
        ...p,
        command: { kind: 'makePromise', data: { promise: p.id } },
      })),
      { id: 'nothing', ...none },
    ],
  };
}

/** What setting `law` to `setting` would do to the promise, or undefined when it breaks nothing. */
export function warnOf(w: WorldState, law: string, setting: string): string | undefined {
  const broken = wouldBreak(w, content, law, setting);
  if (!broken) return undefined;
  const by = Math.abs(content.purpose.promise.broken.by);
  return `You promised ${broken.asker}: “${broken.promise}.” This breaks it. It is remembered for good, and standing falls by ${by}.`;
}

/** Every setting that would break the promise now, by "law:setting", with its warning. */
export function warnings(w: WorldState): Record<string, string> {
  const out: Record<string, string> = {};
  for (const law of content.laws.laws)
    for (const s of law.settings) {
      const warn = warnOf(w, law.id, s.id);
      if (warn) out[`${law.id}:${s.id}`] = warn;
    }
  return out;
}

function promiseOf(w: WorldState): PurposeView['promise'] {
  const p = promiseNow(w, content);
  if (!p) return undefined;
  const held =
    p.holder === undefined
      ? ''
      : p.holder
        ? `, and ${p.holder} holds you to it now`
        : ', and only the chronicle holds you to it now';
  const kept = p.kept ? ` Years kept: ${p.kept}.` : '';
  return {
    name: `“${p.promise}.”`,
    asked: `${p.asker} asked it${held}`,
    so: p.waits
      ? 'It waits for the day a lord claims the valley.'
      : `${p.broken ? 'Broken' : 'Kept so far'}: ${p.so}.${kept}`,
    broken: p.broken,
    note: `${p.if} The chronicle judges it on ${p.judged}.`,
    why: p.lines[0]!,
  };
}

/** What the valley is for: the promise, and the aim taken or those on offer. */
export function purposeView(w: WorldState): PurposeView {
  const promise = promiseOf(w);
  const aim = aimNow(w, content);
  const list = aim ? [] : aimOffers(w, content);
  const { head, body } = content.purpose.aim;
  const season = content.calendar.seasons[clockAt(w.tick, content.calendar).season]!;
  return {
    ...(promise && { promise }),
    ...(aim && {
      aim: {
        name: aim.name,
        since: `backed on ${aim.since}`,
        now: `${aim.now} It ends on ${aim.until}.`,
        back: aim.back,
        why: aim.lines[0]!,
      },
    }),
    ...(list.length && {
      offers: {
        head,
        body: body.replace('{season}', season),
        list: list.map((o) => ({
          ...{ id: o.id, name: cap(o.name), art: o.art, why: o.lines[0]! },
          says: `${o.why} ${o.says}`,
        })),
      },
    }),
  };
}
