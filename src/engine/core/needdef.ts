// One need from Vulcan's life file (P2.2): its rates, words and weight in the mood, and whether
// it alerts once it lasts (V-391). Split from life.ts to keep that file under its limit.

export interface NeedDef {
  id: string;
  name: string;
  /** Fall an hour; under `low` a warning line; under `seek` they go to put it right. */
  fall: number;
  low: number;
  seek: number;
  lowWord: string;
  okWord: string;
  /** Its share of the mood. */
  weight: number;
  /** Its warning line is notable once a person a day (V-092). */
  quiet?: boolean;
  /** Under its line a whole day, or while sick or hurt, it is an alert (V-391). */
  lasting?: boolean;
  asleepFall?: number; // falls this much an hour asleep, not `fall`
  /** The memory gained while under the line (V-154). */
  memory?: string;
  /** What a person under the line thinks (V-154). */
  thoughts: readonly string[];
}
