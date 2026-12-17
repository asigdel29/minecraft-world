// Amanatides-Woo traversal visits only cells along the eye ray.
import { blocks } from "./blocks.js";

/** Resolve the half-height parts of a slab or stair without targeting the air above it. */
function intersectParts(boxes, x, y, z, origin, direction, limit) {
  let nearest = null;
  for (const box of boxes) {
    let near = -Infinity;
    let far = limit;
    let axis = 0;
    for (let i = 0; i < 3; i++) {
      const delta = direction[i];
      const start = origin[i] - [x, y, z][i];
      if (!delta) {
        if (start < box[i] || start > box[i + 3]) far = -Infinity;
        continue;
      }
      const a = (box[i] - start) / delta;
      const b = (box[i + 3] - start) / delta;
      if (Math.min(a, b) > near) {
        near = Math.min(a, b);
        axis = i;
      }
      far = Math.min(far, Math.max(a, b));
    }
    if (far < Math.max(0, near) || (nearest && near >= nearest.distance)) continue;
    const normal = [0, 0, 0];
    normal[axis] = -Math.sign(direction[axis]);
    nearest = { nx: normal[0], ny: normal[1], nz: normal[2], distance: Math.max(0, near) };
  }
  return nearest;
}

/** Return the first visible face and distance in blocks. Camera probes ignore plants and water. */
export function raycast(world, origin, direction, limit = 5, solidOnly = false) {
  const length = Math.sqrt(direction.x ** 2 + direction.y ** 2 + direction.z ** 2);
  if (!length || !Number.isFinite(length) || !Number.isFinite(limit)) return null;
  const dx = direction.x / length;
  const dy = direction.y / length;
  const dz = direction.z / length;
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  const sx = dx < 0 ? -1 : 1;
  const sy = dy < 0 ? -1 : 1;
  const sz = dz < 0 ? -1 : 1;
  const deltaX = Math.abs(1 / dx);
  const deltaY = Math.abs(1 / dy);
  const deltaZ = Math.abs(1 / dz);
  let tx = dx ? (x + (sx > 0 ? 1 : 0) - origin.x) / dx : Infinity;
  let ty = dy ? (y + (sy > 0 ? 1 : 0) - origin.y) / dy : Infinity;
  let tz = dz ? (z + (sz > 0 ? 1 : 0) - origin.z) / dz : Infinity;
  let distance = 0;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  while (distance <= limit) {
    const id = world.getBlock(x, y, z);
    if (id && (!solidOnly || blocks[id].solid)) {
      const block = blocks[id];
      if (block.shape === "slab" || block.shape === "stairs") {
        const hit = intersectParts(block.boxes, x, y, z, [origin.x, origin.y, origin.z], [dx, dy, dz], limit);
        if (hit) return { x, y, z, id, ...hit };
      } else {
        return { x, y, z, nx, ny, nz, distance, id };
      }
    }
    nx = ny = nz = 0;
    if (tx <= ty && tx <= tz) {
      distance = tx;
      tx += deltaX;
      x += sx;
      nx = -sx;
    } else if (ty <= tz) {
      distance = ty;
      ty += deltaY;
      y += sy;
      ny = -sy;
    } else {
      distance = tz;
      tz += deltaZ;
      z += sz;
      nz = -sz;
    }
  }
  return null;
}
