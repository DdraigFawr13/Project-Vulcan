// How people go about the map: the way they face and the step of their walk.

export type Facing = 'n' | 'e' | 's' | 'w';

/** Milliseconds a step takes, and the steps of a walk (Morgan's walk form, Q3 A: steady). */
const STEP = 140;
const STEPS = 4;

/** The way a step faces: along its longer side. */
export function headingOf(dx: number, dy: number): Facing {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'e' : 'w';
  return dy > 0 ? 's' : 'n';
}

/** The step of the walk after `walked` ms of it; none for someone who stands. */
export const stepAt = (walked: number): number | undefined =>
  walked ? Math.floor(walked / STEP) % STEPS : undefined;
