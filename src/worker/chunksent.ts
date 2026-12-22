// The map chunks a snapshot sends: those changed since they were last sent (split from worker.ts
// in 8P Slice 2, which put it over its 400-line limit).
import { chunksAcross, chunksDown, chunkTiles, layerOf, type WorldState } from '../engine/index.ts';
import type { ChunkView } from './protocol.ts';

/** Chunks changed since they were last sent (`sent`, chunk versions per level, which this
 * updates), on every reached level; a surface chunk also when its known land `grown` (6W Slice 6). */
export function changedChunks(w: WorldState, sent: number[][], grown: Set<number>): ChunkView[] {
  const chunks: ChunkView[] = [];
  const across = chunksAcross(w.map);
  for (let z = 0; z <= w.map.levels.length; z += 1) {
    const layer = layerOf(w.map, z);
    if (!layer) continue;
    const seen = (sent[z] ??= []);
    for (let cy = 0; cy < chunksDown(w.map); cy += 1)
      for (let cx = 0; cx < across; cx += 1) {
        const i = cy * across + cx;
        if (seen[i] === layer.chunkVersions[i] && !(z === 0 && grown.has(i))) continue;
        seen[i] = layer.chunkVersions[i]!;
        chunks.push(chunkTiles(w.map, cx, cy, z, w.tick));
      }
  }
  return chunks;
}
