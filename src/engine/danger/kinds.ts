// The kinds of danger (V-440 q1): for each, what lasts now, which ledger lines tell of it and which
// end it. Each reads its own system's rows; a new threat adds one entry here.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import {
  beastDef,
  beastWords,
  breachLine,
  breachNow,
  cavebeastsOf,
  denOf,
} from '../below/index.ts';
import { burningNow, blazeNow } from '../blaze/index.ts';
import { dragonOf } from '../dragon/index.ts';
import { famineNow } from '../goods/index.ts';
import { illDef } from '../health/index.ts';
import { hostNow, walkersOfHost } from '../host/index.ts';
import { outbreakNow } from '../outbreak/index.ts';
import { houseName } from '../build/index.ts';
import { raidersOf, raidsNow } from '../raid/index.ts';
import { animalsOf, packOf } from '../wild/index.ts';

/** A danger that lasts now, as its own system's rows have it. */
export interface Live {
  of: number;
  name: string;
  /** The line it began with. */
  line: number;
  /** Its foes are among us now. */
  hot: boolean;
  at?: { x: number; y: number } | undefined;
}

export interface Kind {
  id: string;
  now(world: WorldState, content: EngineContent): Live[];
  /** The start of the types of its lines. */
  tells: readonly string[];
  /** The types that end it. */
  ends: readonly string[];
  /** Kept only if one of these was told of it: a pack that came and went is no danger past. */
  only?: string;
}

const spot = (r: EntityRow | undefined) => r && { x: r['x'] as number, y: r['y'] as number };

const foe = (rows: EntityRow[]) => spot(rows.find((r) => r['state'] === 'in'));

const PLACE_OF: Readonly<Record<string, string>> = { rick: 'the hay rick', pile: 'the woodpile' };

function fireNow(world: WorldState, content: EngineContent): Live[] {
  const b = blazeNow(world);
  if (!b) return [];
  const t = burningNow(world).find((r) => r['blaze'] === b.id);
  const place = PLACE_OF[(t?.['what'] as string | undefined) ?? ''];
  const house = b['house'] as number;
  const name = place ?? (house ? `the ${houseName(world, content, house)}` : 'the valley');
  const at = t && {
    x: (t['x'] as number) + Math.floor((t['w'] as number) / 2),
    y: (t['y'] as number) + Math.floor((t['h'] as number) / 2),
  };
  return [{ of: b.id, name, line: b['line'] as number, hot: true, at }];
}

function raidsLive(world: WorldState): Live[] {
  return raidsNow(world)
    .filter((r) => r['state'] !== 'coming')
    .map((r) => {
      const hot = r['state'] === 'in';
      const camp = { x: r['cx'] as number, y: r['cy'] as number };
      return {
        ...{ of: r.id, name: r['neighbour'] as string, line: r['line'] as number, hot },
        at: hot ? foe(raidersOf(world, r)) : camp,
      };
    });
}

function belowNow(world: WorldState, content: EngineContent): Live[] {
  const [b, line] = [breachNow(world), breachLine(world)];
  if (!b || !line) return [];
  const den = denOf(world, b);
  const { kin } = beastWords(beastDef(content, den), den['left'] as number);
  const out = foe(cavebeastsOf(world, b).filter((r) => r['z'] === 0));
  const mouth = { x: b['mx'] as number, y: b['my'] as number };
  return [{ of: b.id, name: kin!, line, hot: !!out, at: out ?? mouth }];
}

function deadNow(world: WorldState): Live[] {
  const h = hostNow(world);
  if (!h?.['rose']) return [];
  const at = foe(walkersOfHost(world, h));
  return [{ of: h.id, name: '', line: h['rose'] as number, hot: !!at, at }];
}

function dragonHere(world: WorldState): Live[] {
  const d = dragonOf(world);
  if (!d || !['sky', 'in'].includes(d['state'] as string)) return [];
  const hot = d['state'] === 'in';
  return [{ of: d.id, name: d['name'] as string, line: d['came'] as number, hot, at: spot(d) }];
}

/** A pack's name within a sentence. */
export const packName = (pack: EntityRow): string =>
  (pack['name'] as string).replace(/^The /, 'the ');

/** The pack come down to the town for the night. */
function wolvesNow(world: WorldState): Live[] {
  const pack = packOf(world);
  if (!pack?.['visiting'] || !pack['shown']) return [];
  const at = spot(animalsOf(world).find((a) => a['pack'] === pack.id));
  return [{ of: pack.id, name: packName(pack), line: pack['line'] as number, hot: true, at }];
}

function sickNow(world: WorldState, content: EngineContent): Live[] {
  const o = outbreakNow(world);
  if (!o) return [];
  const name = illDef(content, o['ill'] as string)!.name;
  return [{ of: o.id, name, line: o['line'] as number, hot: false }];
}

function hungerNow(world: WorldState): Live[] {
  const f = famineNow(world);
  return f ? [{ of: f.id, name: '', line: f['line'] as number, hot: false }] : [];
}

/** Every kind, gravest first. */
export const KINDS: readonly Kind[] = [
  { id: 'raid', now: raidsLive, tells: ['raid.'], ends: ['raid.took', 'raid.left', 'raid.fought'] },
  {
    ...{ id: 'wolves', now: wolvesNow, only: 'wild.attacked', ends: ['wild.packDrewOff'] },
    tells: ['wild.packAtEdge', 'wild.cry', 'wild.attacked', 'wild.predator', 'wild.packDrewOff'],
  },
  { id: 'fire', now: fireNow, tells: ['blaze.'], ends: ['blaze.out'] },
  { id: 'dead', now: deadNow, tells: ['host.'], ends: ['host.over'] },
  {
    ...{ id: 'below', now: belowNow, tells: ['below.'] },
    ends: ['below.killed', 'below.walled', 'below.gone', 'below.left'],
  },
  {
    ...{ id: 'dragon', now: dragonHere, tells: ['dragon.'] },
    ends: ['dragon.paid', 'dragon.took', 'dragon.hurt', 'dragon.killed'],
  },
  { id: 'outbreak', now: sickNow, tells: ['outbreak.'], ends: ['outbreak.over'] },
  { id: 'famine', now: hungerNow, tells: ['famine.'], ends: ['famine.over'] },
];

export const kindOf = (d: EntityRow): Kind => KINDS.find((k) => k.id === d['kind'])!;
