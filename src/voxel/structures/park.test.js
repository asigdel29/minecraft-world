// Check every portfolio destination against the blocks the visitor can actually reach.
import { describe, expect, it } from "vitest";
import { ATTRACTIONS } from "../../Experience/park/attractions.js";
import { viewFov, viewpoint } from "../../Experience/controls/navigation.js";
import { PANELS } from "../../data/floors.js";
import { B } from "../blocks.js";
import { GROUND } from "../chunk.js";
import { clearSpawn, EYE, playerAt, tick } from "../physics.js";
import { isProtected, paintingAt } from "../protectedCells.js";
import { raycast } from "../raycast.js";
import { createWorld } from "../world.js";
import { generateColumn } from "../worldgen.js";
import { paintings } from "./park.js";

const world = createWorld();
for (let x = -3; x <= 2; x++) {
  for (let z = -3; z <= 2; z++) world.add(generateColumn(x, z));
}

describe("portfolio anchors", () => {
  it("retains every project, all seven rides and the terminal exactly once", () => {
    expect(ATTRACTIONS).toHaveLength(7);
    expect(PANELS).toHaveLength(8);
    const ids = [...PANELS, ...ATTRACTIONS, { id: "terminal" }].map((p) => p.id);
    expect(paintings.map((p) => p.id).sort()).toEqual(ids.sort());
  });

  it("protects only the print and wall cells, one block above the floor", () => {
    expect(paintings).toHaveLength(16);
    for (const { anchor: [x, y, z], width, height, floor, nx, nz } of paintings) {
      expect(y - floor).toBe(1);
      expect(width * height).toBeGreaterThan(0);
      for (let i = 0; i < width; i++) {
        for (let j = 0; j < height; j++) {
          const a = x + i * nz;
          const b = z - i * nx;
          expect(world.getBlock(a, y + j, b)).not.toBe(B.air);
          expect(world.getBlock(a + nx, y + j, b + nz)).toBe(B.air);
          expect(isProtected(a, y + j, b)).toBe(true);
          expect(isProtected(a + nx, y + j, b + nz)).toBe(true);
          expect(isProtected(a + 2 * nx, y + j, b + 2 * nz)).toBe(false);
        }
      }
    }
  });

  it("fits every sign on a portrait phone and keeps the approach clear and in reach", () => {
    expect(paintings.length).toBeGreaterThan(0);
    expect(viewFov(70, 16 / 9)).toBe(70);
    for (const panel of paintings) {
      const { x, y, z, yaw, pitch } = viewpoint(panel);
      const visitor = playerAt(x, y, z);
      expect(clearSpawn(world, visitor)).toBe(true);
      expect(visitor.y, panel.id).toBe(y);
      const hit = raycast(world, { x, y: y + EYE, z }, {
        x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch),
      });
      expect(paintingAt(hit)?.id, panel.id).toBe(panel.id);
      expect(paintingAt({ ...hit, nx: -hit.nx, nz: -hit.nz })).toBeNull();
      const aspect = 390 / 844;
      const width = 2 * hit.distance * aspect * Math.tan(viewFov(70, aspect) * Math.PI / 360);
      expect(width, panel.id).toBeGreaterThan(panel.width * 1.08);
    }
  });

  it("walks up both runs through the open stairwell without a jump", () => {
    for (const floor of [GROUND, GROUND + 6]) {
      const visitor = playerAt(-22.5, floor, 4.54);
      tick(world, visitor, {});
      for (let step = 0; step < 107; step++) tick(world, visitor, { forward: true });
      expect(visitor.y, `floor ${floor}`).toBeCloseTo(floor + 6);
      expect(visitor.grounded).toBe(true);
    }
  });
});
