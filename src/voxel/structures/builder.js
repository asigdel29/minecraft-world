// Block blueprints use integer cells, local coordinates and inclusive ends.
import { B } from "../blocks.js";
import { GROUND, columnKey, indexOf } from "../chunk.js";

/** Group edits by column at design time. A terrain job only stamps its own cells. */
export function blueprint() {
  const columns = new Map();
  const paintings = [];

  /** Rotate a facade so local +Z always points out of the front. */
  function at(x0, z0, nx = 0, nz = 1) {
    const point = (x, y, z) => [x0 + x * nz + z * nx, GROUND + y, z0 - x * nx + z * nz];

    /** Add or replace a cell in the blueprint. Air cuts openings in walls. */
    function put(x, y, z, id) {
      const [wx, wy, wz] = point(x, y, z);
      const key = columnKey(wx >> 4, wz >> 4);
      if (!columns.has(key)) columns.set(key, new Map());
      columns.get(key).set(indexOf(wx, wy, wz), id);
    }

    /** Fill a rectangular region with a single material. */
    function fill(x, y, z, x2, y2, z2, id) {
      for (let b = y; b <= y2; b++) {
        for (let c = z; c <= z2; c++) {
          for (let a = x; a <= x2; a++) put(a, b, c, id);
        }
      }
    }

    /** Make four walls, leaving an empty interior. */
    function room(rx, y, rz, height, id) {
      for (const side of [-1, 1]) {
        fill(-rx, y, side * rz, rx, y + height - 1, side * rz, id);
        fill(side * rx, y, -rz, side * rx, y + height - 1, rz, id);
      }
      fill(1 - rx, y, 1 - rz, rx - 1, y + height - 1, rz - 1, B.air);
    }

    /** Ascend one block per row, with a half-block tread on each riser. */
    function stairs(x, y, z, width, height) {
      for (let i = 0; i < height; i++) {
        fill(x, y + i, z - i, x + width - 1, y + i, z - i, B.stairs);
      }
    }

    /** Step a hip roof in one block per layer. */
    function roof(rx, y, rz, layers, id) {
      for (let i = 0; i < layers; i++) fill(i - rx, y + i, i - rz, rx - i, y + i, rz - i, id);
    }

    /** Define the backing, free space, centre and approach from the same anchor cell. */
    function sign(content, x, floor, z, width = 3, height = 2, backing = B.dark) {
      const y = floor + 1;
      fill(x, y, z, x + width - 1, y + height - 1, z, backing);
      fill(x, y, z + 1, x + width - 1, y + height - 1, z + 1, B.air);
      const anchor = point(x, y, z);
      const [cx, cy, cz] = point(x + (width - 1) / 2, y, z + 0.5);
      paintings.push({
        ...content, anchor, floor: GROUND + floor, width, height, nx, nz,
        center: [cx + 0.5, cy + height / 2, cz + 0.5],
      });
    }
    return { put, fill, room, stairs, roof, sign };
  }

  return { at, columns, paintings };
}
