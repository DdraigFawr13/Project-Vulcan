// Who keeps arms (P8 Slice 3, V-378): the Militia law. Under The willing, those who obey keep
// arms (nature, wounds and memories lean them to it; nobody is made to); under Every able, those
// who obey or grumble. A child, anyone hurt and anyone sick never keeps arms (V-250 q6).
import { ofPerson } from '../entity/index.ts';
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { grown } from '../family/index.ts';
import { boutOf, isDown, openWounds } from '../health/index.ts';
import { settingOf } from '../law/index.ts';

/** The Militia law's id in content `laws.json`. */
export const MILITIA = 'militia';

/** Whether `p` could keep arms: grown, and not down, hurt or sick. */
export const fitForArms = (world: WorldState, content: EngineContent, p: EntityRow): boolean =>
  p['status'] === 'alive' &&
  grown(world, content, p) &&
  !isDown(world, p.id) &&
  !boutOf(world, p.id) &&
  !openWounds(world, p.id).length;

/** A hunter come for a price on a dragon's head (P8 Slice 9): at the bell they go to the trouble,
 * whatever the Militia law. */
export const isHunter = (content: EngineContent, p: EntityRow): boolean =>
  p['master'] === content.dragon.bounty.noun;

/** Whether `p` keeps arms for the valley under the Militia law now. */
export function inMilitia(world: WorldState, content: EngineContent, p: EntityRow): boolean {
  const s = settingOf(world, content, MILITIA);
  if (!s.militia || !fitForArms(world, content, p)) return false;
  const answer = ofPerson(world, 'answer', p.id).find((a) => a['law'] === MILITIA)?.['answer'];
  return answer === 'obeys' || (s.militia === 'able' && answer === 'grumbles');
}
