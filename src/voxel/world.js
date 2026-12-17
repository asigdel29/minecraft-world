// Sparse resident columns. Terrain generation and edit history live outside this hot path.
import { columnKey, indexOf, inside, HEIGHT } from "./chunk.js";
import { blocks } from "./blocks.js";

/** Own the collision and picking grid without a React dependency. */
export function createWorld() {
  const columns = new Map();
  let last;

  /** Rays and swept boxes usually stay in one column. */
  function getColumn(cx, cz) {
    if (last && last.cx === cx && last.cz === cz) return last;
    last = columns.get(columnKey(cx, cz));
    return last;
  }

  /** Read a block at integer world coordinates. Unloaded cells read as air. */
  function getBlock(x, y, z) {
    if (!inside(x, y, z)) return 0;
    const c = getColumn(x >> 4, z >> 4);
    return c ? c.blocks[indexOf(x, y, z)] : 0;
  }

  /** Return both channels, with open sky above the world. */
  function getLight(x, y, z) {
    if (y < 0) return 0;
    if (y >= HEIGHT) return 240;
    return getColumn(x >> 4, z >> 4)?.light[indexOf(x, y, z)] ?? 240;
  }

  /** Do not invent a partial column when an edit races an unload. */
  function setBlock(x, y, z, id) {
    if (!inside(x, y, z) || !Number.isInteger(id) || !blocks[id]) return false;
    const c = getColumn(x >> 4, z >> 4);
    if (!c) return false;
    c.blocks[indexOf(x, y, z)] = id;
    return true;
  }

  /** Replace a complete column after generation or a light rebuild. */
  function add(c) {
    columns.set(columnKey(c.cx, c.cz), c);
    last = c;
  }

  /** Invalidate the one-entry cache before the next lookup. */
  function remove(cx, cz) {
    columns.delete(columnKey(cx, cz));
    last = undefined;
  }

  return { columns, getColumn, getBlock, getLight, setBlock, add, remove };
}
