// What each snapshot changes on the map itself: the ground, and all who move or lie on it.
import type { Renderer } from '../render/index.ts';
import type { FromWorker } from '../worker/index.ts';

export function drawAbout(
  renderer: Renderer,
  message: Extract<FromWorker, { type: 'snapshot' }>,
): void {
  renderer.applyChunks(message.chunks, message.river.floodLine);
  renderer.movePeople(message.walkers, message);
  if (message.animals) renderer.setAnimals(message.animals);
  renderer.setReeve(message.reeve);
  renderer.setRaid(message.raid);
  renderer.setFight(message.fight);
  if (message.finds) renderer.setFinds(message.finds);
}
