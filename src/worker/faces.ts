// The face marks of the founders (Phase 8P Slice 6, docs/SOMEONE_TO_FOLLOW.md "Faces"): each is dealt
// one that no other founder of the valley has, so no two of them share a face. Worked out for the page
// from the valley's seed and the founders' own numbers, as dress.ts works out clothes, and never kept.
import { recordOf, type EntityRow, type WorldState } from '../engine/index.ts';
import { ownPick } from './dress.ts';

/** Paint in three patterns, freckles, rings, a headband and a white streak in the hair. */
export const FACE_MARKS = [
  'bars',
  'diamond',
  'soot',
  'freckles',
  'rings',
  'headband',
  'streak',
] as const;
export type FaceMark = (typeof FACE_MARKS)[number];

const light = (hex: string): boolean =>
  [1, 3, 5].reduce((n, i) => n + parseInt(hex.slice(i, i + 2), 16), 0) > 390;

/** Whether `mark` shows on them: a white streak needs dark hair, and enough of it. */
function shows(mark: FaceMark, p: EntityRow): boolean {
  if (mark !== 'streak') return true;
  const crop = ['orc', 'goblin', 'giant'].includes(p['race'] as string);
  if (p['race'] === 'goblin' || (crop && p['sex'] === 'm')) return false;
  return !light(p['hairColour'] as string);
}

/** Each founder's mark by id. `people` is every row there ever was, so nobody's changes. */
export function marksOf(world: WorldState, people: readonly EntityRow[]): Map<number, FaceMark> {
  let valley = 0;
  for (const c of world.seed) valley = (Math.imul(valley, 31) + c.charCodeAt(0)) >>> 0;
  const dealt = new Map<number, FaceMark>();
  const left = new Set<FaceMark>(FACE_MARKS);
  for (const p of people) {
    if (recordOf(world, p['arrived'] as number)?.type !== 'people.arrived') continue;
    const mark = ownPick(
      p.id,
      valley % 9973,
      [...left].filter((m) => shows(m, p)),
    );
    if (!mark) continue;
    dealt.set(p.id, mark);
    left.delete(mark);
  }
  return dealt;
}
