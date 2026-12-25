// Public surface of the ledger: emit with its template check, text rendering, NDJSON, "why?" and
// sealing old days.
export { linesAfter } from './after.ts';
export { emit, templatesOf } from './emit.ts';
export type { EventFields, Templates } from './emit.ts';
export { renderEvent, toNdjson } from './render.ts';
export { findEvent, recordOf, whyOf } from './why.ts';
export type { Cause } from './why.ts';
export { allLines, RECENT_DAYS, sealDays } from './seal.ts';
export { notableOf } from './notable.ts';
export type { Notable } from './notable.ts';
export { FOOD_FOLD, foldOf, LAWLESS, lawlessFold } from './fold.ts';
export type { Fold } from './fold.ts';
