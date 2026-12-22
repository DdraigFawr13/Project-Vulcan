// Small shapes split out of the larger schema files to keep each under its limit: a house size,
// what alerts among needs and moods (8P Slice 1, V-391), and one ledger event type.
import { map, num, obj, opt, str } from './schema';
import { id, text } from './schema-fields';

// A house size or stage: a footprint of walls round a floor, and how many it sleeps.
export const HOUSE_SIZE = obj({
  id,
  name: text,
  w: num({ min: 3 }),
  h: num({ min: 3 }),
  sleeps: num({ min: 1 }),
});

// What alerts (life.json, V-391): a `lasting` need under its line `hours` (words `day`), or while
// the person is sick or hurt (`hurt`); a mood fallen to `miserable`, told again only after it has
// been back to `steady` or better.
export const ALERTS = obj({
  hours: num({ min: 1 }),
  day: text,
  hurt: text,
  miserable: text,
  steady: text,
});

// Vulcan's own, not forked: the ledger text of every event type the engine may emit; slots are {actorN}, {subjectN} and data keys, and an event that leaves one empty is refused.
// `notable` (P2.6, P2.7) makes a line an alert and a stop for skip ahead: `{}` always, or data
// values a line must have, alternatives split by `|` (a mood only when it fell low). `stop`
// names the notable line's kind in stops.json (Pause, Slow, Note or Quiet); `recap`, what the
// recaps keep in place of `notable` where the two differ (V-391).
export const EVENT = obj({
  id,
  importance: num({ min: 1, max: 3 }),
  template: text,
  notable: opt(map(str())),
  recap: opt(map(str())),
  stop: opt(str()),
});
