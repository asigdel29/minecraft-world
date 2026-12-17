// Seeded hills, tidal flats and a level park. Generation never depends on load order.
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";
import { PARK_BOUNDS } from "../Experience/park/attractions.js";
import { B } from "./blocks.js";
import { column, indexOf, inside, GROUND } from "./chunk.js";
import { stampPark } from "./structures/park.js";

export const SEED = 2905;
const SEA = 43;
const noise = new ImprovedNoise();
const { minX, minZ, maxX, maxZ } = PARK_BOUNDS;

/** A repeatable random sample for one horizontal cell, including negative coordinates. */
export function sample(x, z, seed) {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + seed;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const outside = (x, z) => Math.max(minX - x, x - maxX, minZ - z, z - maxZ, 0);

/** Blend the buildable plaza into rolling islands without a vertical seam. */
function height(x, z, seed, distance) {
  if (distance === 0) return GROUND;
  const broad = noise.noise(x / 74, z / 74, seed * 0.013);
  const detail = noise.noise(x / 23, z / 23, seed * 0.31);
  return GROUND + Math.round((broad * 31 + detail * 7 - 2) * Math.min(distance / 28, 1));
}

/** A canopy can cross a column edge; evaluate its source in the neighbouring strip too. */
function trees(c, seed, x0, z0) {
  for (let x = x0 - 2; x <= x0 + 17; x++) {
    for (let z = z0 - 2; z <= z0 + 17; z++) {
      if (sample(x, z, seed + 7) > 0.016 || outside(x, z) < 4) continue;
      const ground = height(x, z, seed, outside(x, z));
      if (ground <= SEA + 1) continue;
      const n = sample(x, z, seed + 41);
      const top = ground + 4 + Math.floor(n * 4);
      if (x >> 4 === c.cx && z >> 4 === c.cz) {
        for (let y = ground; y < top; y++) c.blocks[indexOf(x, y, z)] = B.wood;
      }
      const foliage = n < 0.2 ? B.bloom : n < 0.43 ? B.lilac : B.leaf;
      for (let a = Math.max(x0, x - 2); a <= Math.min(x0 + 15, x + 2); a++) {
        for (let b = Math.max(z0, z - 2); b <= Math.min(z0 + 15, z + 2); b++) {
          const r = (a - x) ** 2 + (b - z) ** 2;
          if (r > 6) continue;
          for (let y = top - 1; y <= top + (r < 3 ? 2 : 1); y++) {
            const i = indexOf(a, y, b);
            if (!c.blocks[i]) c.blocks[i] = foliage;
          }
        }
      }
    }
  }
}

/** Generate only the requested column. Edits overlay this immutable starting state. */
export function generateColumn(cx, cz, seed = SEED) {
  const c = column(cx, cz);
  const x0 = cx * 16;
  const z0 = cz * 16;
  if (!inside(x0, 0, z0)) return c;
  for (let z = z0; z < z0 + 16; z++) {
    for (let x = x0; x < x0 + 16; x++) {
      const distance = outside(x, z);
      const top = height(x, z, seed, distance);
      const sand = top <= SEA + 1;
      const meadow = noise.noise(x / 21, z / 21, seed * 0.8);
      const turf = meadow < -0.19 ? B.turf : B.grass;
      const base = indexOf(x, 0, z);
      for (let y = 0; y < top - 1; y++) c.blocks[base + (y << 8)] = y < top - 4 ? B.rock : B.soil;
      c.blocks[base + ((top - 1) << 8)] = sand ? B.sand : turf;
      for (let y = top; y < SEA; y++) c.blocks[base + (y << 8)] = B.water;
      const n = sample(x, z, seed);
      if (!sand && n < 0.055) {
        c.blocks[base + (top << 8)] = n < 0.016 ? B.daisy : n < 0.033 ? B.poppy : B.sprout;
      }
    }
  }
  trees(c, seed, x0, z0);
  stampPark(c);
  return c;
}
