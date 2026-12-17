// Thread entry for terrain, edits, light and mesh. Neighbourhoods share a small base cache.
import { column, columnKey } from "./chunk.js";
import { occludes } from "./blocks.js";
import { generateColumn } from "./worldgen.js";
import { lightColumn } from "./light.js";
import { meshSection } from "./mesher.js";
import { createWorld } from "./world.js";

const cache = new Map();

/** Never transfer or mutate a cached base. Adjacent tasks often reuse six of nine columns. */
function terrain(cx, cz) {
  const key = columnKey(cx, cz);
  let base = cache.get(key);
  if (!base) {
    base = generateColumn(cx, cz).blocks;
    if (cache.size >= 64) cache.delete(cache.keys().next().value);
    cache.set(key, base);
  }
  return column(cx, cz, base.slice());
}

/** A full halo makes a section independent of the order its neighbours arrive in. */
export function buildColumn({ cx, cz, edits }) {
  const world = createWorld();
  for (let x = cx - 1; x <= cx + 1; x++) {
    for (let z = cz - 1; z <= cz + 1; z++) {
      const c = terrain(x, z);
      const changes = edits.get(columnKey(x, z));
      if (changes) for (const [index, id] of changes) c.blocks[index] = id;
      world.add(c);
    }
  }
  lightColumn(world, cx, cz);
  const { blocks, light, sections } = world.getColumn(cx, cz);
  const meshes = sections.map((section, y) => {
    if (!section.blocks.some(Boolean)) return null;
    // A dark cave can still expose rock. Only skip a fully enclosed solid volume.
    if (y < 3 && enclosed(world, cx, y, cz)) return null;
    return meshSection(world, cx, y, cz);
  });
  return { cx, cz, blocks, light, meshes };
}

/** The lower boundary is closed. A hole in any of the six neighbours defeats the shortcut. */
function enclosed(world, cx, y, cz) {
  const solid = (x, h, z) => world.getColumn(x, z).sections[h].blocks.every((id) => occludes[id]);
  return solid(cx, y, cz) && solid(cx, y + 1, cz) && (!y || solid(cx, y - 1, cz)) &&
    solid(cx - 1, y, cz) && solid(cx + 1, y, cz) && solid(cx, y, cz - 1) && solid(cx, y, cz + 1);
}
