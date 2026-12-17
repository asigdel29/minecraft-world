// Exercise the binary protocol in an isolated local room. Do not write to a public park.
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import WebSocket from "ws";
import {
  SEND_INTERVAL, VERSION, packColumn, packEdit, packMove, roomUrl, unpack,
} from "../src/Experience/stores/multiplayerProtocol.js";
import { sharedEdits } from "../src/Experience/stores/sharedEdits.js";
import { B } from "../src/voxel/blocks.js";
import { columnKey } from "../src/voxel/chunk.js";
import { createWorld } from "../src/voxel/world.js";
import { generateColumn } from "../src/voxel/worldgen.js";

const host = process.argv[2] ?? "ws://127.0.0.1:8790";
assert.match(host, /^ws:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d+$/, "Use an isolated loopback relay");
const url = roomUrl(new URL(host).host);
const counts = process.argv.length > 3 ? process.argv.slice(3).map(Number) : [10, 25, 50, 100];
const duration = 15000;
const ticks = duration / SEND_INTERVAL;
const editEvery = 500 / SEND_INTERVAL;
const cx = 30;
const cz = 30;
const key = columnKey(cx, cz);

/** Run real predictions and reconciliation. The transport test has no renderer. */
function replica(index, count) {
  const world = createWorld();
  world.add(generateColumn(cx, cz));
  const game = {
    world, edits: new Map(), player: { x: index, y: 90, z: 0 },
    stream: { entries: new Map([[key, { cx, cz }]]), changed() {}, invalidate() {} },
  };
  return {
    index, socket: new WebSocket(url), game, edits: sharedEdits(game),
    sent: new Float64Array(ticks), changes: new Map(), received: new Uint32Array(count),
  };
}

/** Report nearest-rank delivery times in milliseconds, including the last drained frames. */
function percentiles(samples) {
  samples.sort();
  const at = (q) => Number(samples[Math.ceil(samples.length * q) - 1].toFixed(2));
  return { p50: at(0.5), p95: at(0.95), p99: at(0.99) };
}

/** Time the sender-to-recipient path on one monotonic clock, without changes to the wire format. */
async function wave(count) {
  assert.ok(Number.isInteger(count) && count >= 2 && count <= 100, "Use 2 to 100 clients");
  const clients = Array.from({ length: count }, (_, i) => replica(i, count));
  const slots = new Map();
  const motion = new Float64Array(count * (count - 1) * ticks);
  const edits = new Float64Array(count * count * ticks / editEvery);
  let moves = 0;
  let confirmations = 0;
  let failure;

  /** A missing connection or frame is a failed wave, not a smaller successful sample. */
  async function until(ready, stage) {
    const deadline = performance.now() + 30000;
    while (!ready()) {
      if (failure) throw failure;
      if (performance.now() > deadline) {
        throw new Error(`${stage}: ${moves}/${motion.length} poses, ${confirmations}/${edits.length} edits`);
      }
      await delay(10);
    }
    if (failure) throw failure;
  }

  /** Verify order per sender for poses and across the entire room for edits. */
  function receive(client, raw, binary) {
    if (!binary) {
      const join = JSON.parse(raw);
      if (join.self) {
        client.slot = join.slot;
        slots.set(join.slot, client);
        client.socket.send(packColumn(cx, cz));
      }
      return;
    }
    const packet = unpack(raw);
    if (packet?.type === "column") {
      if (client.op === undefined) {
        client.op = packet.op;
        client.edits.snapshot(packet);
      } else client.final = packet;
      return;
    }
    if (packet?.type === "poses") {
      for (const pose of packet.poses) delivered(client, pose);
    } else delivered(client, packet);
  }

  /** Count every pose, including all samples delivered in the same WebSocket message. */
  function delivered(client, packet) {
    const sender = slots.get(packet?.slot);
    if (!sender) throw new Error("Unexpected visitor or packet. Use a separate local relay.");
    if (packet.type === "pose") {
      // Each move advances exactly 1/16 block. This is lossless in a float32.
      const tick = packet.z * 16;
      const expected = client.received[sender.index]++;
      if (tick !== expected || sender === client) {
        throw new Error(`Pose ${sender.slot} -> ${client.slot}: expected ${expected}, got ${tick}. ` +
          `Sent ${sender.sent.filter(Boolean).length} ticks, received ${moves} poses and ${confirmations} edits. ` +
          `Delivery took ${(performance.now() - sender.sent[tick]).toFixed(1)} ms.`);
      }
      motion[moves++] = performance.now() - sender.sent[tick];
    } else {
      assert.equal(packet.type, "ack");
      assert.equal(packet.op, ++client.op, "Edit gap or duplicate");
      const sent = sender.changes.get(packet.seq);
      assert.ok(sent, "Unknown edit");
      edits[confirmations++] = performance.now() - sent;
      client.edits.receive(packet, client.slot);
    }
  }

  try {
    for (const client of clients) {
      const { socket, index } = client;
      socket.on("open", () => {
        socket.send(JSON.stringify({ type: "join", version: VERSION, character: { username: `load-${index}` } }));
      });
      socket.on("error", (error) => { failure ??= error; });
      socket.on("close", () => { failure ??= new Error(`Visitor ${index} disconnected`); });
      socket.on("message", (raw, binary) => {
        if (failure) return;
        try {
          receive(client, raw, binary);
        } catch (error) {
          failure = error;
        }
      });
    }
    await until(() => clients.every((c) => c.op !== undefined), "Initial snapshots");
    const start = performance.now();
    let lag = 0;
    for (let tick = 0; tick < ticks; tick++) {
      const due = start + tick * SEND_INTERVAL;
      await delay(Math.max(0, due - performance.now()));
      if (failure) throw failure;
      lag = Math.max(lag, performance.now() - due);
      for (const c of clients) {
        const { player } = c.game;
        player.z = tick / 16;
        c.sent[tick] = performance.now();
        c.socket.send(packMove({ ...player, yaw: Math.PI, pitch: 0 }, true));
        if ((tick + c.index) % editEvery) continue;
        // Mix contended cells with private cells. Include both material and air overrides.
        const round = Math.floor(tick / editEvery);
        const cell = round % 2 ? c.index : 255;
        const block = [B.air, B.brick, B.lamp][(round + c.index) % 3];
        const change = c.edits.local(cx * 16 + (cell & 15), 110, cz * 16 + (cell >> 4), block, true, Date.now());
        c.changes.set(change.seq, performance.now());
        c.socket.send(packEdit(change));
      }
    }
    const seconds = (performance.now() - start + SEND_INTERVAL) / 1000;
    await until(() => moves === motion.length && confirmations === edits.length, "Fan-out");
    for (const c of clients) c.socket.send(packColumn(cx, cz));
    await until(() => clients.every((c) => c.final), "Final snapshots");
    const expected = clients[0].game.edits.get(key);
    assert.ok(expected.size > count, "Missing cell edits");
    const grid = clients[0].game.world.getColumn(cx, cz).blocks;
    for (const c of clients) {
      assert.equal(c.edits.expire(Infinity), 0, "Outstanding prediction");
      assert.equal(c.final.op, c.op);
      for (const sender of clients) {
        assert.equal(c.received[sender.index], c === sender ? 0 : ticks, "Missing final pose");
      }
      assert.deepEqual(c.game.edits.get(key), expected, "Replica mismatch");
      assert.deepEqual(c.game.world.getColumn(cx, cz).blocks, grid, "Collision grid mismatch");
      assert.deepEqual(new Map(c.final.rows.map(({ idx, block }) => [idx, block])), expected, "SQLite mismatch");
    }
    console.log(JSON.stringify({
      clients: count, hz: Number((ticks / seconds).toFixed(2)), maxSendLagMs: Math.round(lag),
      moves, confirmations, delivery: (moves + confirmations) / (motion.length + edits.length),
      motionMs: percentiles(motion), editMs: percentiles(edits), converged: true,
    }));
  } finally {
    for (const { socket } of clients) socket.close();
  }
}

assert.equal(SEND_INTERVAL, 50, "The load contract requires 20 Hz");
for (const count of counts) await wave(count);
