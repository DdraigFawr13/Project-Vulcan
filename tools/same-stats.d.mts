export type Run = {
  valley: string;
  years: number;
  alive: number[];
  first: Record<string, number>;
  moments: Record<string, number | null>;
  ambitions: {
    set: number;
    met: number;
    failed: number;
    open: number;
    how?: Record<string, number>;
  };
  factions: { name: string; members: number; cause: string; state: string }[];
  leans: string[] | null;
  time: { work: number; pastime: number; nothing: number; other: number };
};
export const TARGETS: {
  orderMax: number;
  leansMin: number;
  failShare: [number, number];
  nothingMax: number;
  turningPerYear: number;
};
export function ranks(values: number[]): number[];
export function orderMatch(
  a: Record<string, number>,
  b: Record<string, number>,
  before: number,
): { r: number | null; n: number };
export function pairs(
  runs: Run[],
  before: number,
  story?: Set<string>,
): { a: string; b: string; r: number | null; n: number; all: number | null }[];
export function pct(part: number, whole: number): number | null;
export function tableOf(runs: Run[], before: number, story?: Set<string>): string;
