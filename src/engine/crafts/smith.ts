// Smithing (Bundle 3, V-041, V-088): nobody orders a tool. Someone who has done tool work in the
// last week and has no tool of that kind, or one worse than the best metal with ingots in the
// colony could make (a better material, whatever the quality), is a want (for a kind with
// `holders`, only that many who do its work most); the smith makes the want of whoever does that
// work most first, one smith at a time. A free person able to smith, with a
// forge standing, fetches the ingots and charcoal from wherever they lie (as smelting does) and
// carries them, then works at the forge `minutes × 2 × skilled ÷ (skilled + level)`; when the
// tool is finished the carried inputs are used up and the tool lies with the cart. Its quality is their smithing level plus a roll of up
// to `roll` from the `craft` stream, worded as furniture is. Wants never pull ingots: with none
// to be had, or with no charcoal, one alert says what is lacking. Open wants also count towards
// the charcoal the clamp burns (`toolCharcoal`).
import { entityOf } from '../entity/index.ts';
import { knackScore } from '../gift/index.ts';
import { streamFor, type EntityRow } from '../core/index.ts';
import { piecesOf, qualityOf } from '../build/index.ts';
import {
  broughtIn,
  freeTools,
  haveOf,
  ingotWant,
  layTool,
  memoTools,
  mergeTrails,
  restOf,
  speedOf,
  trailOf,
  trailText,
  type Step,
  withStep,
} from '../goods/index.ts';
import type { SystemContext } from '../sim/index.ts';
import { able, canStandBeside, declineIfUnable, fetchKind, giveTool } from '../band/index.ts';
import { goBeside, heldMaterial, heldSpeed, materialSpeed, mostUsed } from '../band/index.ts';
import { outranked, people, practise, priorityLine, reachableOf, skillOf } from '../band/index.ts';
import { readyFor, scaled, spotOf, useHeld, worked } from '../band/index.ts';
import { firstFine } from './fine.ts';
import { askFor, askPace, madeForAsk } from './askmade.ts';

const JOB = 'smith';

/** The smith job (tools.json `job`): its workplace is the forge piece, its skill what they practise. */
export const jobOf = (ctx: SystemContext) =>
  ctx.content.jobs.find((j) => j.id === ctx.content.tools.job)!;
export const forgeOf = (ctx: SystemContext) => piecesOf(ctx.world, jobOf(ctx).workplace ?? '')[0];

export interface ToolWant {
  person: EntityRow;
  kind: string;
  /** The material to make it in: the best with ingots held; undefined when none. */
  material?: string;
}

/** The best material a tool of `kind` can be made of now from the ingots the colony holds
 * (charcoal is burned for it, not required to be on hand). */
export function makeable(
  ctx: SystemContext,
  kind: string,
  have: (ingot: string) => number = (ingot) => haveOf(ctx.world, ctx.content, ingot),
): string | undefined {
  const { content } = ctx;
  const k = content.tools.kinds.find((t) => t.id === kind)!;
  return [...content.tools.materials]
    .filter((m) => m.ingot)
    .sort((a, b) => b.speed - a.speed)
    .find((m) => have(m.ingot!) >= k.ingots)?.id;
}

/** Who wants a tool now, whoever works longest at the kind first; ties by kind order, person id.
 * A want is no tool of the kind held or free, or only a lower material than the best the colony's
 * ingots could make (a poor tool of that material is not made again). Those being made now are
 * left out unless `all`. Worked out once until the tick, a line or a tool changes (every person
 * asks each minute). */
export const toolWants = (ctx: SystemContext, all = false): ToolWant[] =>
  memoTools(ctx.world, ctx.content, all ? 'wants:all' : 'wants', () => wantsNow(ctx, all));

function wantsNow(ctx: SystemContext, all: boolean): ToolWant[] {
  const { world, content } = ctx;
  const making = people(world)
    .filter((q) => q['job'] === JOB)
    .map((q) => `${q['plan']}:${String(q['making']).split(':')[0]}`);
  const out: (ToolWant & { minutes: number })[] = [];
  // Ingots held, counted once for every kind (nothing changes while the wants are worked out).
  const ingots = new Map<string, number>();
  const have = (ingot: string) => {
    if (!ingots.has(ingot)) ingots.set(ingot, haveOf(world, content, ingot));
    return ingots.get(ingot)!;
  };
  for (const kind of content.tools.kinds) {
    const material = makeable(ctx, kind.id, have);
    const best = material ? content.tools.materials.find((m) => m.id === material)!.speed : 0;
    const free = freeTools(world, content, kind.id)[0];
    for (const row of mostUsed(ctx, kind.id).slice(0, kind.holders ?? Infinity)) {
      const person = entityOf(world, 'person', row['person'] as number)!;
      if (!all && making.includes(`${person.id}:${kind.id}`)) continue;
      const have = Math.max(
        heldMaterial(ctx, person.id, kind.id),
        free ? materialSpeed(content, free) : 0,
      );
      if (material ? have < best : have === 0)
        out.push({
          person,
          kind: kind.id,
          ...(material && { material }),
          minutes: row['minutes'] as number,
        });
    }
  }
  return out.sort((a, b) => b.minutes - a.minutes);
}

/** Charcoal the open tool wants that have ingots would burn (the clamp's burner counts it). */
export const toolCharcoal = (ctx: SystemContext): number =>
  toolWants(ctx, true)
    .filter((w) => w.material)
    .reduce((n, w) => n + ctx.content.tools.kinds.find((k) => k.id === w.kind)!.charcoal, 0);

function stop(p: EntityRow): false {
  Object.assign(p, { job: '', plan: 0, target: -1, work: 0, making: '', ask: 0 });
  return false;
}

/** The names of the ingot materials, e.g. "bronze or iron", and the plates that hold their ingots. */
function ingotWords(ctx: SystemContext): { metals: string; plates: string } {
  const { content } = ctx;
  const ingots = content.tools.materials.filter((m) => m.ingot);
  const plate = (ingot: string) =>
    content.work.stock.find((s) => s.good === ingot)?.name ??
    content.items.find((i) => i.id === ingot)!.name;
  return {
    metals: ingots.map((m) => m.name).join(' or '),
    plates: ingots.map((m) => plate(m.ingot!)).join(' or '),
  };
}

/** What the colony is doing about missing ingots: if an ingot want for a tool metal is open
 * (worn tools put one there by themselves), the miners and smelter are on it; else the plate. */
function ingotFix(ctx: SystemContext): string {
  const { world, content } = ctx;
  const open = content.tools.materials.some((m) => {
    const r = content.metal.recipes.find((x) => x.makes === m.ingot);
    return !!r && ingotWant(world, content, r.id) > 0;
  });
  return open
    ? 'the smelter is making some'
    : `raise the ${ingotWords(ctx).plates} plate to have one made`;
}

/** Says once, until it changes, what a tool want lacks: `key` is the state that holds the line. */
function lacking(
  ctx: SystemContext,
  key: 'noIngots' | 'noCharcoal',
  forge: EntityRow,
  w: ToolWant,
  lack: string,
  fix: string,
): void {
  if (ctx.state[key]) return;
  ctx.state[key] = ctx.emit('smith.noIngots', {
    causes: [forge['made'] as number].filter((l) => l > 0),
    actors: [w.person.id],
    data: {
      who: w.person['name'] as string,
      tool: ctx.content.tools.kinds.find((k) => k.id === w.kind)!.name,
      lack,
      fix,
    },
  });
}

/** Takes up smithing the top tool want if a forge stands and nobody free who puts Smith higher
 * could; else says once that wants wait for ingots or for charcoal. */
export function takeUpSmithing(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content, state } = ctx;
  const job = content.tools.job;
  if (!able(content, p, job)) {
    declineIfUnable(ctx, p, job);
    return false;
  }
  const forge = forgeOf(ctx);
  if (!forge) return false;
  const wants = toolWants(ctx);
  const made = wants.filter((w) => w.material);
  if (!wants.length) Object.assign(state, { noIngots: 0, noCharcoal: 0 });
  if (people(world).some((q) => q.id !== p.id && q['job'] === JOB)) return false;
  const fuel = content.tools.charcoal;
  const kindOf = (w: ToolWant) => content.tools.kinds.find((t) => t.id === w.kind)!;
  const ingotOf = (w: ToolWant) => content.tools.materials.find((t) => t.id === w.material)!.ingot!;
  // The first want, in order, whose ingots and charcoal can be fetched from wherever they lie.
  const want = made.find(
    (w) =>
      reachableOf(ctx, p, ingotOf(w)) >= kindOf(w).ingots &&
      reachableOf(ctx, p, fuel) >= kindOf(w).charcoal,
  );
  if (!made.length) {
    state['noCharcoal'] = 0;
    if (wants[0])
      lacking(ctx, 'noIngots', forge, wants[0], `${ingotWords(ctx).metals} ingots`, ingotFix(ctx));
    return false;
  }
  state['noIngots'] = 0;
  if (!want) {
    // The clamp burns charcoal for open wants (charcoal.ts); this says it is being waited for.
    if (reachableOf(ctx, p, fuel) < kindOf(made[0]!).charcoal) {
      const name = content.items.find((i) => i.id === fuel)!.name;
      lacking(ctx, 'noCharcoal', forge, made[0]!, name, `the clamp must burn some`);
    }
    return false;
  }
  state['noCharcoal'] = 0;
  const k = kindOf(want);
  if (outranked(ctx, p, job, () => true)) return false;
  if (!canStandBeside(ctx, p, forge['x'] as number, forge['y'] as number)) return false;
  // A hammer is needed (V-195): without one they knap their own or do other work.
  const tool = readyFor(ctx, p, job);
  if (tool !== 'ok') return tool === 'knap';
  const m = content.tools.materials.find((t) => t.id === want.material)!;
  const mine = want.person.id === p.id;
  p['took'] = ctx.emit('work.tookUpSmithing', {
    causes: [forge['made'] as number, priorityLine(world, p.id, job)].filter(
      (l): l is number => !!l,
    ),
    actors: [p.id],
    data: {
      name: p['name'] as string,
      what: `${/^[aeiou]/.test(m.name) ? 'an' : 'a'} ${m.name} ${k.name}`,
      who: mine ? 'themself' : (want.person['name'] as string),
      why: heldSpeed(ctx, want.person.id, k.id)
        ? `a slower ${k.name} for the work ${mine ? 'they do' : (want.person['name'] as string) + ' does'} most`
        : `no ${k.name} for the work ${mine ? 'they do' : (want.person['name'] as string) + ' does'} most`,
    },
  });
  Object.assign(p, {
    job: JOB,
    plan: want.person.id,
    making: `${k.id}:${m.id}`,
    target: -1,
    work: -1,
    ask: 0,
  });
  return smithing(ctx, p);
}

type Kind = SystemContext['content']['tools']['kinds'][number];
type Material = SystemContext['content']['tools']['materials'][number];

/** Whom the tool is for: the person in `plan`, alive, or (6C Slice 3) the ask `p` works, still
 * taken up; undefined when neither holds. */
function forWhom(
  ctx: SystemContext,
  p: EntityRow,
): { ask?: EntityRow; target?: EntityRow } | undefined {
  if (p['ask']) {
    const ask = askFor(ctx, p);
    return ask ? { ask } : undefined;
  }
  const target = entityOf(ctx.world, 'person', p['plan'] as number);
  return target && target['status'] === 'alive' ? { target } : undefined;
}

/** The work minutes for the piece: slower for the less skilled, and for a grumbler at an ask. */
function minutesOf(ctx: SystemContext, p: EntityRow, k: Kind, level: number, ask?: EntityRow) {
  const tools = ctx.content.tools;
  const pace = ask ? askPace(ctx, p, ask) : 100;
  const minutes = Math.ceil(
    (k.minutes * 2 * tools.skilled * pace) / (100 * (tools.skilled + level)),
  );
  return scaled(ctx, p, tools.job, minutes);
}

/** One minute of smithing; false when it is done or cannot go on (they look for work again). */
export function smithing(ctx: SystemContext, p: EntityRow): boolean {
  const { world, content } = ctx;
  const forge = forgeOf(ctx);
  const [kindId, materialId] = String(p['making']).split(':');
  const k = content.tools.kinds.find((t) => t.id === kindId);
  const m = content.tools.materials.find((t) => t.id === materialId);
  const whom = forWhom(ctx, p);
  if (!forge || !k || !m?.ingot || !whom) return stop(p);
  // First fetch the ingots and charcoal from wherever they lie, and carry them.
  for (const [kind, need] of [
    [m.ingot, k.ingots],
    [content.tools.charcoal, k.charcoal],
  ] as const) {
    const got = fetchKind(ctx, p, kind, need);
    if (got === 'none') return stop(p);
    if (got === 'walking') return true;
  }
  const at = spotOf(p);
  const [fx, fy] = [forge['x'] as number, forge['y'] as number];
  const beside = at.z === 0 && Math.abs(at.x - fx) + Math.abs(at.y - fy) === 1;
  if (!beside) return goBeside(ctx, p, fx, fy) || stop(p);
  const level = skillOf(world, p, skillName(ctx));
  if ((p['work'] as number) < 0) p['work'] = minutesOf(ctx, p, k, level, whom.ask);
  p['work'] = (p['work'] as number) - 1;
  worked(ctx, p, content.tools.job);
  practise(ctx, p, skillName(ctx), p['took'] as number);
  if ((p['work'] as number) > 0) return true;
  finish(ctx, p, k, m, level, whom);
  stop(p);
  return true;
}

/** The tool is finished: the ingots and charcoal carried are used up, and it is made for whom. */
function finish(
  ctx: SystemContext,
  p: EntityRow,
  k: Kind,
  m: Material,
  level: number,
  whom: { ask?: EntityRow; target?: EntityRow },
): void {
  const most = ctx.content.metal.trail.most;
  const trails: Step[][] = [];
  for (const [kind, n] of [
    [m.ingot!, k.ingots],
    [ctx.content.tools.charcoal, k.charcoal],
  ] as const)
    for (const used of useHeld(ctx, p, kind, n)) trails.push(trailOf(used));
  const step: Step = { s: 'made', who: p['name'] as string, tick: ctx.world.tick };
  const trail = trailText(withStep(mergeTrails(trails, most), step, most));
  const tool = { kind: k.id, material: m.id, level, trail };
  if (whom.ask) madeForAsk(ctx, p, whom.ask, tool);
  else made(ctx, p, whom.target!, tool);
}

const skillName = (ctx: SystemContext): string => jobOf(ctx).skill ?? '';

/** The tool is made: a line, the tool lies with the cart, and whoever it is for takes it if it is
 * better than theirs. */
function made(
  ctx: SystemContext,
  p: EntityRow,
  target: EntityRow,
  tool: { kind: string; material: string; level: number; trail: string },
) {
  const { world, content } = ctx;
  const t = content.tools;
  const rolled = tool.level + streamFor(world, t.stream).between(-t.roll, t.roll);
  const score = knackScore(ctx, p, rolled);
  const word = qualityOf(content, score);
  const k = t.kinds.find((x) => x.id === tool.kind)!;
  const m = t.materials.find((x) => x.id === tool.material)!;
  const forge = forgeOf(ctx);
  const plain = word.id === 'plain' ? '' : `${word.word} `;
  const what = `${/^[aeiou]/.test(plain || m.name) ? 'an' : 'a'} ${plain}${m.name} ${k.name}`;
  const line = ctx.emit('smith.made', {
    causes: [p['took'] as number, forge?.['made'] as number].filter((l) => l > 0),
    actors: [...new Set([p.id, target.id])],
    data: {
      name: p['name'] as string,
      what,
      who: target.id === p.id ? 'themself' : (target['name'] as string),
    },
  });
  const item = layTool(world, content, restOf(world, content), {
    ...{ kind: tool.kind, material: tool.material, quality: word.id, made: line },
    trail: tool.trail,
    maker: p.id,
  });
  broughtIn(world, content, item['kind'] as string, 1, line);
  firstFine(ctx, p, score, word.word, what, line);
  if (heldSpeed(ctx, target.id, tool.kind) < speedOf(content, item))
    giveTool(ctx, item, target, 'it was made for them');
}
