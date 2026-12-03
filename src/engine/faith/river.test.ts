// 6F Slice 3 (V-287 q5): only the Wells and the River Mothers keep the river holy. Their priest
// gives it food from the store before the wet months; with no priest the offering is skipped with
// a line, and a flood within the year after a skipped one is told as the river taking its due.
import { describe, expect, it } from 'vitest';
import { content } from '../../content/index.ts';
import {
  addEntity,
  allLines,
  createSim,
  createWorld,
  TICKS_PER_DAY,
  TICKS_PER_HOUR,
} from '../index.ts';
import { layItem, storeOf } from '../goods/index.ts';
import { contextFor } from '../sim/system.ts';
import { weatherSystem } from '../weather/index.ts';
import { riverHour } from './river.ts';
import { faithSystem } from './system.ts';

const sim = createSim(content);
type World = ReturnType<typeof createWorld>;
const lines = (w: World, type: string) => allLines(w).filter((e) => e.type === type);
const cal = content.calendar;
const month = cal.monthNames.indexOf(content.worship.river.month);
/** The first day of the offering month of year 1, at the offering hour. */
const offeringTick =
  month * cal.daysPerMonth * TICKS_PER_DAY + content.worship.river.hour * TICKS_PER_HOUR;

function withCreed(faith: string, priest: boolean): { w: World; creed: number } {
  const w = createWorld(sim, 'anvil');
  const people = (w.entities['person'] ?? []).filter((p) => p['status'] === 'alive');
  const creed = addEntity(w, 'creed', {
    ...{ faith, name: 'The Wells', title: 'Wellkeeper', kind: 'shrine-stone', shrine: 0 },
    ...{ line: w.begunEvent, priest: priest ? people[0]!.id : 0, named: 0, cult: 0 },
  });
  for (const p of people)
    addEntity(w, 'faithful', { person: p.id, creed, devotion: 5, prayed: 0, until: 0, was: 0 });
  w.tick = offeringTick;
  return { w, creed };
}

describe('the river kept holy (6F Slice 3)', () => {
  it('a skipped offering and a flood become the river taking its due', () => {
    const { w } = withCreed('wells', false);
    riverHour(contextFor(w, sim, faithSystem));
    const [skipped] = lines(w, 'faith.offeringSkipped');
    expect(skipped!.data['why']).toBe('there is no Wellkeeper to make it');
    const wx = contextFor(w, sim, weatherSystem);
    wx.state['top'] = wx.emit('weather.floodTop', { data: { rise: '2.4', tiles: 9 } });
    riverHour(contextFor(w, sim, faithSystem));
    const [angry] = lines(w, 'faith.riverAngry');
    expect(angry!.causes).toEqual([wx.state['top'], skipped!.id]);
    // Told once only.
    riverHour(contextFor(w, sim, faithSystem));
    expect(lines(w, 'faith.riverAngry')).toHaveLength(1);
  });

  it('the priest gives food from the store, and a faith that does not keep the river gives none', () => {
    const { w } = withCreed('wells', true);
    riverHour(contextFor(w, sim, faithSystem));
    // With nothing to eat in store, the priest has nothing to give.
    expect(lines(w, 'faith.riverOffering')).toHaveLength(0);
    expect(lines(w, 'faith.offeringSkipped')[0]!.data['why']).toBe(content.worship.river.why.food);
    const fed = withCreed('wells', true).w;
    const at = storeOf(fed)[0]!;
    layItem(fed, {
      kind: 'berries',
      count: 3,
      x: at['x'] as number,
      y: at['y'] as number,
      z: 0,
      made: 1,
    });
    riverHour(contextFor(fed, sim, faithSystem));
    const [given] = lines(fed, 'faith.riverOffering');
    // Food kinds are plural or mass words: 'some berries', never 'a berries'.
    expect(given!.data['gift']).toBe('some berries');
    const other = withCreed('hall', false).w;
    riverHour(contextFor(other, sim, faithSystem));
    expect(lines(other, 'faith.offeringSkipped')).toHaveLength(0);
  });
});
