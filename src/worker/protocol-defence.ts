// The Defences row's view (P8 Slice 3 part 2), split from protocol-build.ts to keep it under
// 400 lines.

/** The Defences row (P8 Slice 3 part 2, V-385). */
export interface DefenceRow {
  want: { level: number; word: string };
  /** The guard post and watch post asked: `plan` or `built`, where, and why each was asked. */
  works: { id: number; name: string; state: string; x: number; y: number; why: string }[];
  /** What the colony would put up next and why; none while a work is planned. */
  next?: string;
  /** "Arn stands guard tonight.", while someone does. */
  guard?: string;
}
