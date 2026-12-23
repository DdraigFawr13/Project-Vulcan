// How each kind on the Building page stands, in one line under its name (8U Slice 4): the worker's
// words, or its counts put in words. What a row would mend (no ground, no soil, what people put up
// with) is said there first, in ember, so a folded row hides nothing that needs the player.
import type { BuildView } from '../worker/index.ts';

export interface Standing {
  say: string;
  /** It needs a look: ember. */
  look?: boolean;
}

export const NO_GROUND = 'No ground near the green fits a house';

export const stands = (state: string): string => (state === 'built' ? 'built' : 'planned');

/** `say`, unless people put up with something that row would mend. */
export function feltOr(view: BuildView, row: string, say: string): Standing {
  const felt = view.felt.find((f) => f.row === row);
  return felt ? { say: `${felt.what}: ${felt.count}`, look: true } : { say };
}

/** "60 tiles, 1 planned". */
export function fieldsNow(view: BuildView): Standing {
  if (view.noField) return { say: 'No good soil fits a field', look: true };
  const laid = view.fields.filter((f) => f.state !== 'plan');
  const planned = view.fields.length - laid.length;
  const tiles = laid.reduce((n, f) => n + f.tiles, 0);
  const parts = [tiles ? `${tiles} tiles` : '', planned ? `${planned} planned` : ''];
  return { say: parts.filter(Boolean).join(', ') || 'none planned' };
}

/** What is needed, with how many are planned. */
export function housesNow(view: BuildView, planned: number): Standing {
  if (view.noGround) return { say: NO_GROUND, look: true };
  return feltOr(view, 'house', planned ? `${planned} planned; ${view.need}` : view.need);
}

/** "26 stretches, 100 tiles laid", or what is being laid. */
export function waysNow(ways: BuildView['roads']['roads']): string {
  const going = ways.find((r) => r.state !== 'built');
  if (going) return `laying, ${going.done} of ${going.tiles} tiles`;
  const tiles = ways.reduce((n, r) => n + r.tiles, 0);
  return ways.length
    ? `${ways.length} stretch${ways.length === 1 ? '' : 'es'}, ${tiles} tiles laid`
    : 'none laid yet';
}

/** What the colony would put up next, else what stands. */
export function defenceNow(view: BuildView['defence']): Standing {
  const built = view.works.filter((w) => w.state === 'built').length;
  return { say: view.next || (built ? `${built} standing` : 'none asked for yet') };
}

/** How the great work stands; one left untouched as long as its warning says so first. */
export function workNow(w: NonNullable<BuildView['work']>): Standing {
  const left = w.untouched;
  return left && left.days >= left.warn ? { say: left.text, look: true } : { say: w.words };
}
