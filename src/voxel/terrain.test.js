// Check deterministic generation, section seams, light channels and packed geometry.
import { describe, expect, it } from "vitest";
import { B, blocks, inventory, OPAQUE, CUTOUT, BLEND, tiles } from "./blocks.js";
import { column, columnKey, indexOf, BORDER, HEIGHT, GROUND } from "./chunk.js";
import { createWorld } from "./world.js";
import { generateColumn, SEED } from "./worldgen.js";
import { lightColumn } from "./light.js";
import { meshSection } from "./mesher.js";
import { buildColumn } from "./buildColumn.js";
import { tilePixels } from "./textures.js";

/** Use a nonempty reproducible sample instead of a hash of an all-air column. */
function hash(c) {
  expect(c.blocks.some(Boolean)).toBe(true);
  return c.blocks.reduce((h, b) => Math.imul(h ^ b, 16777619), 2166136261);
}

describe("column grid", () => {
  it("keeps signed coordinates distinct and drops evicted cache entries", () => {
    const world = createWorld();
    for (const cx of [-32, -2, -1, 0, 1, 31]) {
      for (const cz of [-32, -1, 0, 31]) world.add(column(cx, cz));
    }
    expect(world.columns.size).toBe(24);
    for (const [x, y, z] of [[-1, 127, -1], [-17, 16, 0], [-512, 0, -512], [511, 127, 511]]) {
      expect(world.setBlock(x, y, z, B.brick)).toBe(true);
      expect(world.getBlock(x, y, z)).toBe(B.brick);
      expect(world.getColumn(x >> 4, z >> 4).sections[y >> 4].blocks[indexOf(x, y & 15, z)]).toBe(B.brick);
    }
    expect(world.getBlock(0, 127, 0)).toBe(0);
    world.remove(31, 31);
    expect(world.getBlock(511, 127, 511)).toBe(0);
    expect(world.setBlock(511, 127, 511, 2)).toBe(false);
    for (const cell of [[BORDER, 0, 0, 1], [0, HEIGHT, 0, 1], [0, -1, 0, 1], [0, 0, 0, 255]]) {
      expect(world.setBlock(...cell)).toBe(false);
    }
  });

  it("generates the same island independent of visitation order and responds to a new seed", () => {
    const a = hash(generateColumn(-9, 7));
    const b = hash(generateColumn(-1, 0));
    expect(hash(generateColumn(-9, 7))).toBe(a);
    expect(hash(generateColumn(-1, 0))).toBe(b);
    expect(hash(generateColumn(-9, 7, SEED + 1))).not.toBe(a);
  });

  it("overlays air and a high block without modifying the cached base", () => {
    const cells = new Map([[indexOf(-1, 0, -1), 0], [indexOf(-1, 115, -1), B.heart]]);
    const edited = buildColumn({ cx: -1, cz: -1, edits: new Map([[columnKey(-1, -1), cells]]) });
    expect(edited.blocks[255]).toBe(0);
    expect(edited.meshes[7][OPAQUE].length).toBeGreaterThan(0);
    const base = buildColumn({ cx: -1, cz: -1, edits: new Map() });
    expect(base.blocks[255]).toBe(B.rock);
    expect(base.meshes[7]).toBeNull();
  });

  it("has a complete tile array with separate layers for turf", () => {
    expect(inventory.length).toBeGreaterThanOrEqual(56);
    expect(tiles.length).toBeLessThan(256);
    expect(tilePixels().byteLength).toBe(tiles.length * 16 * 16 * 4);
    expect(new Set(blocks[B.turf].faces).size).toBe(3);
    for (const block of inventory) {
      expect(block.faces).toHaveLength(6);
      for (const face of block.faces) expect(tiles[face]).toBeTruthy();
    }
  });
});

describe("section output", () => {
  it("merges flat runs, removes the common face across a seam and preserves AO", () => {
    const world = createWorld();
    world.add(column(0, 0));
    world.add(column(1, 0));
    const mesh = () => meshSection(world, 0, 0, 0)[OPAQUE];
    world.setBlock(14, 4, 8, B.plank);
    expect(mesh().length / 8).toBe(6);
    world.setBlock(15, 4, 8, B.plank);
    expect(mesh().length / 8).toBe(6);
    world.setBlock(16, 4, 8, B.plank);
    expect(mesh().length / 8).toBe(5);
    world.setBlock(14, 5, 9, B.jam);
    expect(mesh().some((word, i) => !(i & 1) && word >>> 29)).toBe(true);
  });

  it("separates plants, glass and half-height shapes", () => {
    const world = createWorld();
    world.add(column(0, 0));
    world.setBlock(1, 5, 2, B.step);
    world.setBlock(5, 5, 2, B.sprout);
    world.setBlock(8, 5, 2, B.glass);
    const passes = meshSection(world, 0, 0, 0);
    expect(passes[OPAQUE].length / 8).toBe(6);
    expect(passes[CUTOUT].length / 8).toBe(2);
    expect(passes[BLEND].length / 8).toBe(6);
    expect(passes[OPAQUE].some((p, i) => !(i & 1) && (p >> 6 & 63) === 11)).toBe(true);
  });

  it("carries a lamp across a column boundary and removes the light with it", () => {
    const world = createWorld();
    world.add(column(0, 0));
    world.add(column(-1, 0));
    world.setBlock(-1, GROUND, 4, B.lamp);
    lightColumn(world, 0, 0);
    expect(world.getLight(0, GROUND, 4)).toBe(0xfe);
    expect(world.getLight(7, GROUND, 4) & 15).toBe(7);
    expect(world.getLight(14, GROUND, 4) & 15).toBe(0);
    world.setBlock(-1, GROUND, 4, 0);
    world.setBlock(0, GROUND + 1, 4, B.rock);
    lightColumn(world, 0, 0);
    expect(world.getLight(0, GROUND, 4)).toBe(0xe0);
  });
});
