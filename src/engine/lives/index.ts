// Public surface of the lives system (Phase 8P Slice 6): everyone's life in short, and who to
// follow next.
export { livesSystem } from './system.ts';
export { lifeStory, momentsOf } from './tell.ts';
export type { LifeSeason, Moment } from './tell.ts';
export { mostToTell, nextAfter } from './next.ts';
export type { Next } from './next.ts';
