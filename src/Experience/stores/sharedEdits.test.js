// Predict edits against an actual generated column, including cross-client order and late snapshots.
import { describe, expect, it, vi } from "vitest";
import { B } from "../../voxel/blocks.js";
import { columnKey, indexOf } from "../../voxel/chunk.js";
import { createWorld } from "../../voxel/world.js";
import { generateColumn } from "../../voxel/worldgen.js";
import { sharedEdits } from "./sharedEdits.js";

const x = -7;
const y = 12;
const z = 4;
const key = columnKey(-1, 0);
const idx = indexOf(x, y, z);

/** Replace only the rendering callbacks, not the grid or reconciliation rules. */
function client(slot) {
  const world = createWorld();
  world.add(generateColumn(-1, 0));
  const stream = {
    entries: new Map([[key, { cx: -1, cz: 0 }]]),
    changed: vi.fn(), invalidate: vi.fn(),
  };
  const game = { edits: new Map(), world, stream, player: { x: 0, y: 48, z: 20 } };
  const edits = sharedEdits(game);
  return {
    ...edits, game,
    value: () => world.getBlock(x, y, z),
    edit: (block, online = true) => ({ ...edits.local(x, y, z, block, online, 0), slot }),
    ack: (change, op) => edits.receive({ ...change, op }, slot),
    baseline: (op, rows) => edits.snapshot({ cx: -1, cz: 0, op, rows }),
  };
}

describe("visible edits", () => {
  it("applies instantly and does not remesh a matching echo", () => {
    const a = client(1);
    const edit = a.edit(B.air);
    expect(a.value()).toBe(B.air);
    expect(a.game.stream.changed).toHaveBeenCalledTimes(1);
    a.ack(edit, 1);
    expect(a.game.stream.changed).toHaveBeenCalledTimes(1);
    expect(a.expire(5000)).toBe(0);
  });

  it("keeps a newer prediction when an earlier change is rejected", () => {
    const a = client(1);
    const first = a.edit(B.glass);
    const second = a.edit(B.lamp);
    a.ack({ ...first, type: "reject", block: B.rock }, 0);
    expect(a.value()).toBe(B.lamp);
    a.ack({ ...second, type: "reject", block: B.gold }, 3);
    expect(a.value()).toBe(B.gold);
  });

  it("rolls back after 3 seconds to the newest confirmation or to the original terrain", () => {
    const a = client(1);
    a.edit(B.air);
    expect(a.expire(2999)).toBe(0);
    expect(a.expire(3000)).toBe(1);
    expect(a.value()).toBe(B.rock);
    const edit = a.edit(B.lamp);
    a.ack({ ...edit, block: B.brick, slot: 2 }, 42);
    expect(a.value()).toBe(B.lamp);
    expect(a.expire(3500)).toBe(1);
    expect(a.value()).toBe(B.brick);
    a.ack(edit, 43);
    expect(a.value()).toBe(B.lamp);
  });

  it("combines live ops, an older snapshot, an in-flight edit and a stale reply", () => {
    const a = client(1);
    const own = a.edit(B.lamp);
    a.ack({ ...own, slot: 2, block: B.air }, 9);
    a.baseline(7, [{ idx, block: B.brick }, { idx: idx + 1, block: B.gold }]);
    expect(a.value()).toBe(B.lamp);
    expect(a.game.world.getBlock(x + 1, y, z)).toBe(B.gold);
    a.ack(own, 8);
    expect(a.value()).toBe(B.air);
    a.baseline(5, []);
    expect(a.game.world.getBlock(x + 1, y, z)).toBe(B.gold);
    expect(a.game.stream.invalidate).toHaveBeenCalledTimes(1);
  });

  it("drops solo changes on resync and prevents a pre-reset acknowledgement from returning", () => {
    const a = client(1);
    a.edit(B.gold, false);
    expect(a.value()).toBe(B.gold);
    expect(a.expire(Infinity)).toBe(0);
    a.reconnect();
    a.baseline(5, []);
    expect(a.value()).toBe(B.rock);
    const change = a.edit(B.air);
    a.reset(7);
    a.ack(change, 6);
    expect(a.value()).toBe(B.rock);
    expect(a.game.edits.size).toBe(0);
    a.ack(change, 8);
    expect(a.value()).toBe(B.air);
  });

  it("retires a rejected prediction even when the last room operation was a reset", () => {
    const a = client(1);
    a.reset(7);
    const edit = a.edit(B.lamp);
    expect(a.value()).toBe(B.lamp);
    a.ack({ ...edit, type: "reject", block: B.rock }, 7);
    expect(a.value()).toBe(B.rock);
    expect(a.expire(Infinity)).toBe(0);
  });

  it("converges for all six order-preserving interleavings of two edits from each visitor", () => {
    const orders = ["AABB", "ABAB", "ABBA", "BAAB", "BABA", "BBAA"];
    expect(new Set(orders).size).toBe(6);
    for (const order of orders) {
      const a = client(1);
      const b = client(2);
      const queue = { A: [a.edit(B.air), a.edit(B.lamp)], B: [b.edit(B.plank), b.edit(B.glass)] };
      let op = 0;
      for (const name of order) {
        const change = queue[name].shift();
        op++;
        a.ack(change, op);
        b.ack(change, op);
        expect(a.value()).toBe(queue.A.length ? B.lamp : change.block);
        expect(b.value()).toBe(queue.B.length ? B.glass : change.block);
      }
      expect(a.value()).toBe(b.value());
      expect(a.game.edits).toEqual(b.game.edits);
    }
  });
});
