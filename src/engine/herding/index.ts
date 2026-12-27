// Public surface of the herding system.
export { attacksMinute, syncLures } from './fight.ts';
export { armourOf, blowOn, FIGHT_TABLES, fightsOf, type Blow } from './blows.ts';
export { fishing, takeUpFishing } from './fish.ts';
export { isNight, predatorRung, predatorsOf, upAndAbout, sheltered } from './flee.ts';
export { bloodOf, fightScene, type FightScene } from './look.ts';
export { herdWatch, herding, takeUpHerding } from './herd.ts';
export { endHunt, hunting, takeUpHunting, tracksMinute } from './hunt.ts';
export { fightRaid, type RaidFight } from './raid.ts';
export { boutOf, boutsOf, castsShown, inBout } from './rounds.ts';
export { fightRaiders, type FoeKind, type RaidersFought, type RaidSide } from './raiders.ts';
export { traitsIn } from './courage.ts';
export { foesIn, partyOf, robbersIn, strikersIn } from './raidfoes.ts';
export { isWatchFire, lateUntil, watching } from './watch.ts';
