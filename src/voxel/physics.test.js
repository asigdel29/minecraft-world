// Verify real player sweeps, not the retired model ray or a separate collision stub.
import { describe, expect, it } from "vitest";
import { B } from "./blocks.js";
import { column } from "./chunk.js";
import { clearSpawn, playerAt, tick } from "./physics.js";
import { raycast } from "./raycast.js";
import { createWorld } from "./world.js";

/** A short runway with a real edge at x=8. */
function runway() {
  const world = createWorld();
  world.add(column(0, 0));
  for (let x = 0; x < 8; x++) world.setBlock(x, 1, 2, B.rock);
  const player = playerAt(1.5, 6, 2.5);
  const run = (count, input = {}) => {
    for (let i = 0; i < count; i++) tick(world, player, input);
  };
  run(60);
  return { world, player, run };
}

describe("fixed step", () => {
  it("raises a returning visitor out of a changed floor and leaves a slab exact", () => {
    const { world, player } = runway();
    world.setBlock(1, 2, 2, B.brick);
    world.setBlock(1, 3, 2, B.step);
    expect(clearSpawn(world, player)).toBe(true);
    expect(player.y).toBe(3.5);
    expect(clearSpawn(world, player)).toBe(true);
    expect(player.y).toBe(3.5);
  });

  it("lands, climbs a slab, and cannot walk through a wall", () => {
    const { world, player, run } = runway();
    expect(player.y).toBe(2);
    expect(player.grounded).toBe(true);
    world.setBlock(2, 2, 2, B.step);
    world.setBlock(3, 2, 2, B.brick);
    world.setBlock(3, 3, 2, B.brick);
    run(40, { right: true });
    expect(player.y).toBeCloseTo(2.5);
    expect(player.x).toBeCloseTo(2.7);
  });

  it("keeps a sneaking player on a ledge", () => {
    const { player, run } = runway();
    run(400, { right: true, sneak: true });
    expect(player.grounded).toBe(true);
    expect(player.x).toBeGreaterThan(8.25);
    expect(player.x).toBeLessThan(8.3);
  });

  it("jumps 1.25 blocks and lands at the same height", () => {
    const { player, run } = runway();
    run(1, { jump: true });
    let apex = 0;
    for (let i = 0; i < 60; i++) {
      apex = Math.max(player.y - 2, apex);
      run(1);
    }
    expect(Math.abs(apex - 1.25)).toBeLessThan(0.03);
    expect(player.y).toBe(2);
  });

  it.each([[2, true], [3, false]])("allows three ticks after leaving the edge: wait %i", (ticks, rises) => {
    const { player, run } = runway();
    player.x = 8.28;
    run(1, { right: true });
    expect(player.grounded).toBe(false);
    run(ticks);
    run(1, { jump: true });
    expect(player.vy > 0).toBe(rises);
  });

  it("caps fast diagonal flight and cancels ascent at a ceiling", () => {
    const { world, player, run } = runway();
    player.flying = true;
    world.setBlock(1, 4, 2, B.brick);
    run(5, { jump: true, run: true });
    expect(player.y).toBeCloseTo(2.2);
    run(20, { back: true, right: true, run: true });
    expect(Math.hypot(player.x - 1.5, player.z - 2.5)).toBeCloseTo(7.2);
  });
});

describe("eye ray", () => {
  it("returns the closest signed face, physical distance and exact reach limit", () => {
    const { world } = runway();
    const eye = { x: -5, y: 1.5, z: 2.5 };
    const ray = { x: 3, y: 0, z: 0 };
    expect(raycast(world, eye, ray)).toMatchObject({ nx: -1, ny: 0, nz: 0, x: 0, distance: 5 });
    expect(raycast(world, eye, ray, 4.99)).toBeNull();
    expect(raycast(world, eye, { x: 0, y: 0, z: 0 })).toBeNull();
  });

  it("passes above a slab and ignores flowers only for a camera probe", () => {
    const { world } = runway();
    const eye = { x: 1.5, y: 2.6, z: 2.5 };
    const ray = { x: 1, y: 0, z: 0 };
    world.setBlock(2, 2, 2, B.step);
    world.setBlock(3, 2, 2, B.daisy);
    world.setBlock(4, 2, 2, B.east);
    expect(raycast(world, eye, ray).id).toBe(B.daisy);
    expect(raycast(world, eye, ray, 5, true)).toMatchObject({ id: B.east, nx: -1, distance: 3 });
  });
});
