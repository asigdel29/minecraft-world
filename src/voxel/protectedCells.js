// Only the face cells of each print and the backing cells are reserved.
import { paintings } from "./structures/park.js";
import { BORDER, inside } from "./chunk.js";

const protectedCells = new Set();
const walls = new Map();
const key = (x, y, z) => (y << 20) | ((x + BORDER) << 10) | (z + BORDER);

for (const painting of paintings) {
  const { anchor: [x, y, z], width, height, nx, nz } = painting;
  for (let u = 0; u < width; u++) {
    for (let v = 0; v < height; v++) {
      const a = x + u * nz;
      const b = z - u * nx;
      const wall = key(a, y + v, b);
      walls.set(wall, painting);
      protectedCells.add(wall);
      protectedCells.add(key(a + nx, y + v, b + nz));
    }
  }
}

/** Share this rule between optimistic placement and durable acceptance. */
export const isProtected = (x, y, z) => inside(x, y, z) && protectedCells.has(key(x, y, z));

/** Only the painted side of a wall opens content. */
export function paintingAt(hit) {
  if (!hit) return null;
  const panel = walls.get(key(hit.x, hit.y, hit.z));
  return panel && hit.nx === panel.nx && hit.nz === panel.nz ? panel : null;
}
