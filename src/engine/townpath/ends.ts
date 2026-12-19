// How each town path ends (6E Slice 6, V-321 q2, q3 and "the other tests"), looked at on a
// season's first day once it has held a season: the hard town when the law is eased below `from`
// or `share` per cent of those living when it began have left; the lawless town when the law is
// set or a season passes with nothing taken; the tight-fisted town when strangers stay again; the
// feud when one house is gone or a year passes with no blow between them; the emptying town when
// the valley grows again (more living than its fewest, and more have stayed than gone since it began). State: `since`, `n0` (living at its start), `gone0`, `stayed0` (the counts then), `low` (fewest since), `a`,
// `b` (the feud's two).
import type { EngineContent, TownPathDef, WorldState } from '../core/index.ts';
import { alive } from '../entity/index.ts';
import { signsSince } from './signs.ts';
import { blowsOf, housesOf, lawNow, spanOf } from './tests.ts';
import { worldEnd } from './world.ts';

export interface End {
  kind: string;
  words: Record<string, string | number>;
  causes: number[];
}

type State = Record<string, number>;

function lawEnd(world: WorldState, content: EngineContent, d: TownPathDef, st: State) {
  const law = lawNow(world, content, d.law!);
  const eased = d.test === 'hard' ? law.at < law.idx(d.from) : law.s.id !== d.at;
  if (eased)
    return { kind: 'law', words: { setting: law.s.name }, causes: [law.row?.['line'] as number] };
  if (d.test === 'hard') {
    const gone = (st['goneAll'] ?? 0) - (st['gone0'] ?? 0);
    if (gone * 100 >= st['n0']! * d.share!)
      return { kind: 'gone', words: { n: gone, of: st['n0']! }, causes: [st['goneLine']!] };
    return undefined;
  }
  const quiet = !signsSince(world, 'take', world.tick - spanOf(content).season).length;
  return quiet ? { kind: 'quiet', words: {}, causes: [] } : undefined;
}

function feudEnd(world: WorldState, content: EngineContent, st: State): End | undefined {
  const h = housesOf(world, st['a']!, st['b']!);
  if (!h) return { kind: 'gone', words: {}, causes: [] };
  const year = spanOf(content).year;
  if (world.tick - st['since']! < year || blowsOf(world, h, world.tick - year).length)
    return undefined;
  return { kind: 'quiet', words: {}, causes: [] };
}

/** The way `d` ends now, if it does. */
export function endOf(
  world: WorldState,
  content: EngineContent,
  d: TownPathDef,
  st: State,
): End | undefined {
  if (d.test === 'hard' || d.test === 'lawless') return lawEnd(world, content, d, st);
  if (d.test === 'feud') return feudEnd(world, content, st);
  if (!['hard', 'lawless', 'feud', 'tight', 'emptying'].includes(d.test))
    return worldEnd(world, content, d, st);
  if (d.test === 'tight') {
    const stayed = (st['stayedAll'] ?? 0) > (st['stayed0'] ?? 0);
    return stayed ? { kind: 'stayed', words: {}, causes: [st['stayedLine']!] } : undefined;
  }
  return emptyingEnd(world, st);
}

/** The emptying town ends when more live than its fewest and more stayed than went (the dead count
 * as gone, V-370 q2) since it began. */
function emptyingEnd(world: WorldState, st: State): End | undefined {
  const grew = alive(world).length > st['low']!;
  const stayed = (st['stayedAll'] ?? 0) - (st['stayed0'] ?? 0);
  const left = (st['goneAll'] ?? 0) - (st['gone0'] ?? 0);
  const gone = left + (st['deadAll'] ?? 0) - (st['dead0'] ?? 0);
  return grew && stayed > gone
    ? { kind: 'grew', words: {}, causes: [st['stayedLine']!] }
    : undefined;
}
