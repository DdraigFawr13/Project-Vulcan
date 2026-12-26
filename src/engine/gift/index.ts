// Public surface of the gift (P7 Slice 1, V-320, V-325).
export { giftSystem } from './system.ts';
export { giftOf, isGifted, liftOf, rankOf } from './tables.ts';
export { wakeGift } from './study.ts';
export { castsToday } from './cast.ts';
export {
  burstInFight,
  castInFight,
  castsNow,
  castsOpenly,
  fearsBeside,
  fightSpellOf,
  reachInFight,
  seenFighting,
  settleLoosed,
  type FightCaster,
  type Loosed,
} from './fight.ts';
export { giftMinute, takeUpGift } from './job.ts';
export { knackHand, knackScore } from './knack.ts';
export { giveWitchGift, witchKeeps, witchPupilFor, witchPupils, witchReason } from './witch.ts';
export { isWitch } from './learn.ts';
export { readsSchool, schoolBookFor } from './books.ts';
export { fearsOf, mayCast, viewOf, viewsOf, waysNow, type View } from './seen.ts';
