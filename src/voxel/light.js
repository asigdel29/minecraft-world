// Sky and lamp propagation across a 16-cell halo. No light can travel farther.
import { HEIGHT } from "./chunk.js";
import { emission, occludes } from "./blocks.js";

const stride = 50;
const plane = stride * stride;
const offsets = [-1, 1, -stride, stride, -plane, plane];

/** Reuse a padded volume per thread, with an opaque sentinel around the edge. */
function workspace() {
  const size = plane * (HEIGHT + 2);
  return {
    solid: new Uint8Array(size).fill(1),
    sky: new Uint8Array(size),
    lamps: new Uint8Array(size),
    ceiling: new Uint8Array(plane).fill(HEIGHT),
    queue: new Uint32Array(size * 2),
  };
}
let scratch;

/** A cell enters the queue only when it gets brighter. Each edge costs one level. */
function flood(levels, count) {
  const { queue, solid } = scratch;
  for (let i = 0; i < count; i++) {
    const source = queue[i];
    const level = levels[source] - 1;
    if (level <= 0) continue;
    for (let face = 0; face < 6; face++) {
      const next = source + offsets[face];
      if (!solid[next] && levels[next] < level) {
        levels[next] = level;
        queue[count++] = next;
      }
    }
  }
}

/** Rebuild from sources so a removed lamp cannot leave a stale glow in another column. */
export function lightColumn(world, cx, cz) {
  const { solid, sky, lamps, ceiling, queue } = scratch ??= workspace();
  let sources = 0;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const column = world.getColumn(cx + dx, cz + dz);
      const start = 17 + dx * 16 + (17 + dz * 16) * stride;
      for (let z = 0; z < 16; z++) {
        for (let x = 0; x < 16; x++) {
          const h = start + x + z * stride;
          let direct = 15;
          ceiling[h] = 0;
          let p = h + HEIGHT * plane;
          let cell = x + 16 * z + 256 * (HEIGHT - 1);
          for (let y = HEIGHT - 1; y >= 0; y--, cell -= 256, p -= plane) {
            const id = column ? column.blocks[cell] : 0;
            solid[p] = occludes[id];
            if (direct && solid[p]) {
              direct = 0;
              ceiling[h] = y + 1;
            }
            sky[p] = direct;
            lamps[p] = emission[id];
            if (lamps[p]) queue[sources++] = p;
          }
        }
      }
    }
  }
  flood(lamps, sources);
  sources = 0;
  // Only rays beside taller neighbours can fill a shadow.
  for (let z = 1; z <= 48; z++) {
    for (let h = z * stride + 1; h <= z * stride + 48; h++) {
      const end = Math.max(ceiling[h - 1], ceiling[h + 1], ceiling[h - stride], ceiling[h + stride]);
      for (let y = ceiling[h]; y < end; y++) queue[sources++] = h + (y + 1) * plane;
    }
  }
  flood(sky, sources);

  // The mesher samples one extra cell on all sides for smooth corner light.
  for (let z = -1; z <= 16; z++) {
    for (let x = -1; x <= 16; x++) {
      const column = world.getColumn(cx + (x >> 4), cz + (z >> 4));
      if (!column) continue;
      let cell = (x & 15) + 16 * (z & 15);
      let p = plane + 17 + x + (17 + z) * stride;
      for (let y = 0; y < HEIGHT; y++, cell += 256, p += plane) {
        column.light[cell] = (sky[p] << 4) | lamps[p];
      }
    }
  }
}
