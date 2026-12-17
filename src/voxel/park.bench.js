// @vitest-environment node
// Batch short operations so clock reads do not dominate the hot paths.
import assert from "node:assert/strict";
import { bench, describe } from "vitest";
import { B } from "./blocks.js";
import { lightColumn } from "./light.js";
import { meshSection } from "./mesher.js";
import { playerAt, tick } from "./physics.js";
import { raycast } from "./raycast.js";
import { createWorld } from "./world.js";
import { generateColumn } from "./worldgen.js";

const world = createWorld();
for (let cx = -2; cx <= 0; cx++) {
  for (let cz = -2; cz <= 0; cz++) world.add(generateColumn(cx, cz));
}
lightColumn(world, -1, -1);
assert.ok(meshSection(world, -1, 3, -1)[0].length > 0);

// A flat runway and a target five grid crossings away, above the park roof.
for (let z = 0; z < 16; z++) {
  for (let x = 0; x < 16; x++) world.setBlock(x, 100, z, B.rock);
  world.setBlock(8, 110, z, B.glass);
}
const player = playerAt(8, 101, 8, 0.7);
const forward = { forward: true };
const back = { back: true };
const eye = { x: 3.5, y: 110.5, z: 0.5 };
const direction = { x: 1, y: 0, z: 0 };
assert.equal(raycast(world, eye, direction).distance, 4.5);
const batch = 256;

describe("Voxel hot paths", () => {
  bench(`getBlock x${batch}`, () => {
    let sum = 0;
    for (let i = 0; i < batch; i++) sum += world.getBlock((i & 15) - 16, 48, (i >> 4) - 16);
    return sum;
  });

  let block = B.brick;
  bench(`setBlock x${batch}`, () => {
    block = block === B.brick ? B.glass : B.brick;
    for (let i = 0; i < batch; i++) world.setBlock(i & 15, 115, i >> 4, block);
  });

  bench(`raycastStep x${batch * 5}`, () => {
    let sum = 0;
    for (let i = 0; i < batch; i++) {
      eye.z = (i & 15) + 0.5;
      sum += raycast(world, eye, direction).id;
    }
    return sum;
  });

  bench(`tick x${batch}`, () => {
    for (let i = 0; i < batch; i++) tick(world, player, i & 64 ? back : forward);
    return player.stride;
  });

  bench("meshSection x1", () => meshSection(world, -1, 3, -1));
});
