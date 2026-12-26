// The lord system (6C Slice 1, V-210, V-216): the morning after each harvest home the lord's reeve
// comes; the first time, the lord is copied from the Story Generator world into the save. A plain
// seed (no region) has no lord.
import { TICKS_PER_DAY, TICKS_PER_HOUR, today } from '../core/index.ts';
import { passShut } from '../weather/index.ts';
import type { EngineContent, EntityRow } from '../core/index.ts';
import { addEntity, people } from '../entity/index.ts';
import { edgeSpot, nameFrom, roadHeld } from '../band/index.ts';
import { lordOf, namesOf, type Lord } from '../region/index.ts';
import type { System, SystemContext } from '../sim/index.ts';
import { hallSpot, reeveMinute, sendReeve, soughtOf } from './reeve.ts';
import { lordComes } from './visit.ts';
import { LORD_TABLES, lordRow, reeveRow, titleOf } from './tables.ts';
import { setDue } from './tithe.ts';
import { lordAsksDue } from './asks.ts';

/** The first harvest-home supper called after feast `done` (a supper with no couple and no feast
 * day), eaten or not (V-220): the reeve comes for the harvest, not the supper. */
function nextHarvest(ctx: SystemContext): EntityRow | undefined {
  return (ctx.world.entities['feast'] ?? []).find(
    (f) => f.id > (ctx.state['done'] ?? 0) && !(f['couple'] as number[]).length && !f['holy'],
  );
}

/** A name for the reeve from the lord's people, drawn again (up to 20 times) while one of the
 * colony or the lord bears it. */
function reeveName(
  ctx: SystemContext,
  names: EngineContent['cultures'][number]['names'],
  lord: string,
): string {
  const taken = new Set([lord, ...people(ctx.world).map((p) => p['name'] as string)]);
  const sex = ctx.content.lord.reeve.sex;
  let name = nameFrom(ctx.rng(), names, sex);
  for (let k = 0; k < 20 && taken.has(name); k += 1) name = nameFrom(ctx.rng(), names, sex);
  return name;
}

/** Copies the lord into the save, with the name of the reeve who speaks for them. */
function copyLord(ctx: SystemContext, lord: Lord): void {
  const { content } = ctx;
  const names = namesOf(content, lord.culture) ?? content.cultures[0]!.names;
  addEntity(ctx.world, 'lord', {
    ...{ ruler: lord.id, name: lord.name, sex: lord.sex, born: lord.born, age: lord.age },
    ...{ child: lord.child ? 1 : 0, temper: lord.temper, word: lord.temperWord },
    ...{ line: lord.temperLine, byname: lord.byname, realm: lord.realm, kind: lord.kind },
    ...{ title: titleOf(content, lord.kind, lord.sex), home: lord.home, culture: lord.culture },
    ...{ dir: lord.dir, reeve: reeveName(ctx, names, lord.name), named: 0 },
    ...{ steps: [], fine: 0, free: 0, granted: 0, fx: -1, fy: -1, visits: 0 },
    ...{
      tithed: 0,
      tookAt: 0,
      took: '',
      came: 0,
      plea: 0,
      charter: '',
      chartered: 0,
      charterAt: 0,
      market: 0,
    },
  });
}

/** The harvest home the reeve sets out for this minute: the morning after its supper day, once the
 * hour comes, or the first clear morning after raiders camped on his road (P8 Slice 5). A morning
 * missed (a reeve still in the valley, a save loaded later) loses that visit. */
function harvestToday(ctx: SystemContext): EntityRow | undefined {
  const { world, content, state } = ctx;
  const f = nextHarvest(ctx);
  const due = f ? (f['on'] as number) + 1 : 0;
  if (!f || today(world) < due) return undefined;
  const hour = Math.floor((world.tick % TICKS_PER_DAY) / TICKS_PER_HOUR);
  const { arrive, speakBy } = content.lord.reeve;
  const goes = state['held'] === f.id || today(world) === due;
  if (goes && (hour < arrive || hour >= speakBy)) return undefined;
  const from = lordRow(world) ?? lordOf(world.seed, content);
  if (goes && roadHeld(world, (from?.dir as string) ?? '')) {
    state['held'] = f.id;
    return undefined;
  }
  state['done'] = f.id;
  return goes ? f : undefined;
}

/** Sends the reeve for the harvest home due. A valley with no way in from the lord's side loses that
 * visit; the lord is copied only when the reeve can come. */
function maybeSend(ctx: SystemContext): void {
  const { world, content, state } = ctx;
  const f = harvestToday(ctx);
  if (!f) return;
  const known = lordRow(world);
  const lord = known ? undefined : lordOf(world.seed, content);
  if (!known && !lord) {
    state['none'] = 1;
    return;
  }
  const dir = known ? (known['dir'] as string) : lord!.dir;
  if (!edgeSpot(world, content, dir) || !soughtOf(world)) return;
  if (lord) copyLord(ctx, lord);
  sendReeve(
    ctx,
    [f['line'] as number, f['eaten'] as number].filter((n) => n > 0),
  );
}

export const lordSystem: System = {
  id: 'lord',
  every: 'minute',
  stream: 'lord',
  emits: [
    ...['lord.reeveCame', 'lord.named', 'lord.counted', 'lord.reeveLeft', 'lord.tithed'],
    ...['lord.barned', 'lord.carried', 'lord.searched', 'lord.found', 'lord.favour'],
    ...['lord.step', 'lord.men', 'lord.told', 'health.hurt', 'lord.asked', 'lean.known'],
    ...['ask.done', 'ask.late', 'ask.passed', 'ask.unanswered', 'ask.bookTaken'],
    ...['lord.came', 'lord.supper', 'lord.hothead', 'lord.beaten', 'lord.plea', 'lord.rodeOut'],
    ...['lord.prize', 'tool.taken', 'lord.charter', 'lord.marketTaken'],
  ],
  initialState: { done: 0, none: 0, held: 0 },
  tables: LORD_TABLES,
  run(ctx) {
    if (ctx.world.tick % TICKS_PER_HOUR === 0) {
      setDue(ctx);
      lordAsksDue(ctx);
    }
    const r = reeveRow(ctx.world);
    if (r) reeveMinute(ctx, r);
    else if (ctx.state['none']) return;
    // The pass snowed shut (6F Slice 2): neither lord nor reeve sets out.
    else if (passShut(ctx.world)) return;
    // With raiders camped on his road the lord stays home; the reeve comes when it clears.
    else if (
      roadHeld(ctx.world, (lordRow(ctx.world)?.['dir'] as string) ?? '') ||
      !lordComes(
        ctx,
        (c) => sendReeve(ctx, c, true),
        () => hallSpot(ctx.world),
      )
    )
      maybeSend(ctx);
  },
};
