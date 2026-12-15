// The rites of the stone circle and the sky (P7 Slice 7 parts 3 and 4), hourly: what the valley
// makes of the weather-caller's calls (blame.ts); the hungry stone's keepers (stone.ts); the
// necromancer (P7 Slice 8: dead.ts, raise.ts, deadmoot.ts); the fey-touched (fey.ts, taken.ts). The calls themselves and the teacher's day at
// the circle are worked in the people's minute (call.ts, trip.ts, through people `jobs.ts`).
// Draws from the `cunning` stream (the cunning crafts' own), after it. Owns the `skycall` and `blessing` tables.
import type { System } from '../sim/index.ts';
import { SKY_TABLES } from './call.ts';
import { skyLines } from './blame.ts';
import { STONE_TABLES, stoneDay, stoneLines } from './stone.ts';
import { DEAD_TABLES, deadDay } from './dead.ts';
import { deadLines } from './deadmoot.ts';
import { FEY_TABLES, feyDay, feyHour } from './fey.ts';

export const riteSystem: System = {
  id: 'rite',
  every: 'hour',
  stream: 'cunning',
  tables: { ...SKY_TABLES, ...STONE_TABLES, ...DEAD_TABLES, ...FEY_TABLES },
  emits: [
    ...['circle.trip', 'rite.called', 'rite.strained', 'rite.blamed'],
    ...['rite.offered', 'rite.beast', 'rite.asked', 'rite.thrown'],
    ...['rite.sat', 'rite.spoke', 'rite.raised', 'rite.deadWarned', 'rite.deadCast'],
    'rite.deadBook',
    ...['rite.feyLost', 'rite.feyGift', 'rite.feyBargain'],
    ...['rite.feyTaken', 'rite.feyHome', 'rite.feyNever'],
  ],
  run(ctx) {
    skyLines(ctx);
    stoneLines(ctx);
    stoneDay(ctx);
    deadLines(ctx);
    deadDay(ctx);
    feyHour(ctx);
    feyDay(ctx);
  },
};
