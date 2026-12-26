// Tests only: a whole house put up at once, for systems that need one standing.
import type { EngineContent, EntityRow, WorldState } from '../core/index.ts';
import { addEntity } from '../entity/index.ts';
import { greenOf } from './ring.ts';

/** A house of `wall` under `roof`, its corner (dx, dy) from the green, with walls, door and floor. */
export function house(
  w: WorldState,
  content: EngineContent,
  dx: number,
  dy: number,
  wall = 'wall-stone',
  owner = 0,
): EntityRow {
  const g = greenOf(w);
  const [x, y, width] = [g.x + dx, g.y + dy, w.map.width];
  const id = addEntity(w, 'house', {
    ...{ size: 'cottage', x, y, w: 5, h: 5, roof: 'thatch', state: 'built', wall, owner },
    ...{ of: 0, sick: 0, inn: '', hall: 0, line: 0, built: w.begunEvent },
  });
  const index = (part: string) => content.buildings.parts.findIndex((p) => p.id === part) + 1;
  for (let j = 0; j < 5; j += 1)
    for (let i = 0; i < 5; i += 1) {
      const edge = i === 0 || j === 0 || i === 4 || j === 4;
      const part = !edge ? 'floor-wood' : i === 2 && j === 4 ? 'door-wood' : wall;
      w.map.built[(y + j) * width + x + i] = index(part);
      addEntity(w, 'plan', {
        ...{ house: id, part, x: x + i, y: y + j, z: 0, state: 'built', have: 0, also: 0 },
        ...{ work: 0, done: 1, waited: 0, line: 0 },
      });
    }
  return w.entities['house']!.find((h) => h.id === id)!;
}
