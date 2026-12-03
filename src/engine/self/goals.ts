// What each kind of ambition asks (6U Slice 5, V-282 q1): whom it fits and what it is about
// (`fit`), the step a person is at, so two years with none closer gives it up (`step`), and, for
// the kinds the state shows, whether it is reached now (`done`, the line to cite). The kinds a
// ledger line settles (a wedding, a birth, the elder chosen, a calling, a death, the lord's coming)
// are met and lost in `lines.ts`.
import type { AmbitionDef, EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { builtHome, homeFor } from '../build/index.ts';
import { alive } from '../entity/index.ts';
import { bondsOf, courtingOf, otherOf, unwed } from '../family/index.ts';
import { foodDays } from '../goods/index.ts';
import { childrenOf, isOld } from './life.ts';

export interface Fit {
  skill: string;
  about: number;
}

interface Goal {
  fit(w: WorldState, c: EngineContent, def: AmbitionDef, p: EntityRow): Fit | undefined;
  step?(w: WorldState, c: EngineContent, a: EntityRow, p: EntityRow): number;
  done?(w: WorldState, c: EngineContent, a: EntityRow, p: EntityRow, def: AmbitionDef): number;
}

const NONE: Fit = { skill: '', about: 0 };

const skillsOf = (world: WorldState, person: number): EntityRow[] =>
  (world.entities['skill'] ?? []).filter((s) => s['person'] === person);

const level = (s: EntityRow | undefined): number => (s?.['level'] as number | undefined) ?? 0;

const skillOf = (world: WorldState, a: EntityRow): EntityRow | undefined =>
  skillsOf(world, a['person'] as number).find((s) => s['skill'] === a['skill']);

/** A skill ambition is reached once its skill stands at `to`. */
const skilled = (
  w: WorldState,
  _c: EngineContent,
  a: EntityRow,
  _p: EntityRow,
  def: AmbitionDef,
) => (level(skillOf(w, a)) >= (def.to ?? 0) ? (a['line'] as number) : 0);

/** The best of `def`'s skills `p` holds, highest level first. */
function bestSkill(world: WorldState, def: AmbitionDef, p: EntityRow): EntityRow | undefined {
  return skillsOf(world, p.id)
    .filter((s) => def.skills?.includes(s['skill'] as string))
    .sort((a, b) => level(b) - level(a) || a.id - b.id)[0];
}

function masterFit(world: WorldState, _c: EngineContent, def: AmbitionDef, p: EntityRow) {
  const best = bestSkill(world, def, p);
  const to = def.to ?? 0;
  const can = best && level(best) >= (def.from ?? 0) && (best['potential'] as number) >= to;
  return can && level(best) < to ? { skill: best['skill'] as string, about: 0 } : undefined;
}

function learnFit(world: WorldState, _c: EngineContent, def: AmbitionDef, p: EntityRow) {
  const open = skillsOf(world, p.id)
    .filter((s) => def.skills?.includes(s['skill'] as string))
    .filter((s) => (s['potential'] as number) >= (def.from ?? 0))
    .filter((s) => level(s) < (def.under ?? def.to ?? 0))
    .sort((a, b) => (b['potential'] as number) - (a['potential'] as number) || a.id - b.id)[0];
  return open ? { skill: open['skill'] as string, about: 0 } : undefined;
}

/** The one `p` is closest to among those they could court, and how close. */
function closest(world: WorldState, p: EntityRow): { id: number; close: number } {
  const courting = courtingOf(world, p.id);
  if (courting) return { id: courting, close: 1_000_000 };
  const mine = bondsOf(world)
    .filter((b) => (b['a'] === p.id || b['b'] === p.id) && !b['state'])
    .sort((a, b) => (b['close'] as number) - (a['close'] as number) || a.id - b.id)[0];
  return mine ? { id: otherOf(mine, p.id), close: mine['close'] as number } : { id: 0, close: 0 };
}

const courts = (c: EngineContent, p: EntityRow): boolean =>
  c.family.orientations.find((o) => o.id === p['orientation'])?.drawn !== 'none';

const wed = (w: WorldState, p: EntityRow): boolean =>
  !!alive(w).find((q) => q.id === p['partner']) ||
  w.entities['person']?.find((q) => q.id === p['partner'])?.['status'] === 'outlaw';

/** The living, unwed children of `p`, eldest first. */
const unwedChildren = (w: WorldState, p: EntityRow): EntityRow[] =>
  childrenOf(w, p)
    .filter((q) => q['status'] === 'alive' && !q['partner'])
    .sort((a, b) => (a['born'] as number) - (b['born'] as number) || a.id - b.id);

const masterHeld = (w: WorldState): boolean =>
  (w.entities['calling'] ?? []).some((r) => r['calling'] === 'master' && !r['ended']);

/** Others alive who hold a tale about `p`, and the line of the first such tale. */
function remembered(w: WorldState, p: EntityRow): { n: number; line: number } {
  const stories = (w.entities['story'] ?? []).filter((s) => s['about'] === p.id);
  const ids = new Set(stories.map((s) => s.id));
  const living = new Set(alive(w).map((q) => q.id));
  const holders = new Set(
    (w.entities['tale'] ?? [])
      .filter((t) => ids.has(t['story'] as number) && t['person'] !== p.id)
      .map((t) => t['person'] as number)
      .filter((id) => living.has(id)),
  );
  return { n: holders.size, line: (stories[0]?.['event'] as number | undefined) ?? 0 };
}

/** Whom `p` holds a rival memory about, living (6U clashes, or the harvest home's). */
function rivalOf(w: WorldState, c: EngineContent, p: EntityRow): number {
  const ids = new Set([c.self.ambition.rival, 'contest-rival']);
  const living = new Set(alive(w).map((q) => q.id));
  const m = (w.entities['memory'] ?? []).find(
    (r) =>
      r['person'] === p.id && ids.has(r['memory'] as string) && living.has(r['about'] as number),
  );
  return (m?.['about'] as number | undefined) ?? 0;
}

const days = (w: WorldState, c: EngineContent): number => foodDays(w, c, alive(w).length).days;

export const GOALS: Record<AmbitionDef['kind'], Goal> = {
  master: { fit: masterFit, step: (w, _c, a) => level(skillOf(w, a)), done: skilled },
  learn: { fit: learnFit, step: (w, _c, a) => level(skillOf(w, a)), done: skilled },
  house: {
    fit: (w, _c, _d, p) => (builtHome(w, p.id) ? undefined : NONE),
    step: (w, _c, _a, p) => (homeFor(w, p.id) ? 1 : 0),
    done: (w, _c, a, p) => (builtHome(w, p.id) ? (a['line'] as number) : 0),
  },
  marry: {
    fit: (w, c, _d, p) =>
      unwed(w, c, p) && courts(c, p) ? { skill: '', about: closest(w, p).id } : undefined,
    step: (w, _c, a, p) => {
      const courting = courtingOf(w, p.id);
      if (courting) a['about'] = courting;
      return closest(w, p).close;
    },
  },
  child: {
    fit: (w, _c, _d, p) => (wed(w, p) && !childrenOf(w, p).length ? NONE : undefined),
    step: (w, _c, _a, p) =>
      bondsOf(w).some((b) => (b['a'] === p.id || b['b'] === p.id) && b['expect']) ? 1 : 0,
  },
  larder: {
    fit: (w, c, _d, p) => (wed(w, p) && days(w, c) < c.self.ambition.larder ? NONE : undefined),
    step: (w, c) => days(w, c),
    done: (w, c, a) => (days(w, c) >= c.self.ambition.larder ? (a['line'] as number) : 0),
  },
  childWed: {
    fit: (w, _c, _d, p) => {
      const child = unwedChildren(w, p)[0];
      return child ? { skill: '', about: child.id } : undefined;
    },
  },
  elder: {
    fit: (w, _c, _d, p) => (w.entities['standing']?.[0]?.['elder'] === p.id ? undefined : NONE),
  },
  title: {
    fit: (w, _c, def, p) => {
      const best = bestSkill(w, def, p);
      if (masterHeld(w) || !best || level(best) < (def.from ?? 0)) return undefined;
      return { skill: best['skill'] as string, about: 0 };
    },
    step: (w, _c, a) => level(skillOf(w, a)),
  },
  outlive: {
    fit: (w, c, _d, p) => {
      const rival = rivalOf(w, c, p);
      return rival ? { skill: '', about: rival } : undefined;
    },
  },
  tale: {
    fit: (w, c, _d, p) =>
      isOld(w, c, p) && remembered(w, p).n < c.self.ambition.tale ? NONE : undefined,
    step: (w, _c, _a, p) => remembered(w, p).n,
    done: (w, c, a, p) => {
      const r = remembered(w, p);
      return r.n >= c.self.ambition.tale ? r.line || (a['line'] as number) : 0;
    },
  },
  lord: { fit: (w) => ((w.entities['lord'] ?? []).length ? NONE : undefined) },
};

/** The children of `p` still unwed and living, eldest first (the one a `childWed` is about). */
export const nextChild = (w: WorldState, p: EntityRow): number => unwedChildren(w, p)[0]?.id ?? 0;
