// Check shared acceptance rules and the local placement gate on the same cells.
import { describe, expect, it, vi } from "vitest";
import relay, { bucket, Room, validEdit } from "../../../relay.js";
import { B } from "../../voxel/blocks.js";
import { createWorld } from "../../voxel/world.js";
import { column } from "../../voxel/chunk.js";
import { paintings } from "../../voxel/structures/park.js";
import { canPlace } from "../controls/actions.js";
import { packEdit, packMove, unpack, VERSION } from "./multiplayerProtocol.js";

const change = { x: 0, y: 50, z: 0, block: B.brick };
describe("room rules", () => {
  it("enforces bounds, whole coordinates and known blocks, while keeping the house editable", () => {
    expect(validEdit({ x: -14, y: 47, z: -3, block: 0 }, [])).toBe(true);
    expect(validEdit({ x: -512, y: 127, z: 511, block: B.heart }, [])).toBe(true);
    for (const partial of [{ x: 512 }, { z: -513 }, { y: -1 }, { y: 128 }, { x: 0.1 }, { block: 255 }]) {
      expect(validEdit({ ...change, ...partial }, [])).toBe(false);
    }
    expect(paintings.length).toBe(16);
    for (const { anchor: [x, y, z], nx, nz } of paintings) {
      expect(validEdit({ x, y, z, block: 0 }, [])).toBe(false);
      expect(validEdit({ x: x + nx, y, z: z + nz, block: B.rock }, [])).toBe(false);
    }
  });

  it("keeps blocks out of both the local player and a peer across a cell edge", () => {
    const world = createWorld();
    world.add(column(0, 0));
    const position = { x: -0.2, y: 49, z: 0.5 };
    const away = { x: 5, y: 48, z: 5 };
    expect(canPlace(world, 0, 50, 0, position, [])).toBe(false);
    expect(canPlace(world, 0, 50, 0, away, [{ position }])).toBe(false);
    expect(canPlace(world, 0, 50, 0, away, [])).toBe(true);
    expect(validEdit(change, [{ position }])).toBe(false);
    expect(validEdit({ ...change, block: 0 }, [{ position }])).toBe(true);
  });

  it("allows a burst of 40, then refills at 20 per second", () => {
    const take = bucket();
    for (let i = 0; i < 40; i++) expect(take(0)).toBe(true);
    expect(take(0)).toBe(false);
    expect(take(49)).toBe(false);
    expect(take(50)).toBe(true);
    for (let i = 0; i < 20; i++) expect(take(1050)).toBe(true);
    expect(take(1050)).toBe(false);
    expect(take(1049)).toBe(false);
  });

  it("does not apply an old edit twice, including after profile changes and room wake", () => {
    let saved = { slot: 1, character: { username: "Peach" } };
    let current = B.air;
    let op = 0;
    const ws = {
      readyState: 1,
      deserializeAttachment: () => saved,
      serializeAttachment: (next) => { saved = next; },
      send: vi.fn(),
    };
    const sql = { exec: vi.fn((query, ...args) => {
      if (query.startsWith("INSERT OR REPLACE INTO edits")) {
        current = args[3];
        op = args[4];
      }
      return { one: () => ({ op }), toArray: () => [{ block: current }] };
    }) };
    const state = { storage: { sql }, getWebSockets: () => [ws] };
    let room = new Room(state);
    const first = packEdit({ ...change, seq: 1 });
    room.webSocketMessage(ws, first);
    room.webSocketMessage(ws, packEdit({ ...change, block: B.lamp, seq: 2 }));
    room.webSocketMessage(ws, JSON.stringify({ type: "join", version: VERSION, character: { username: "Lime" } }));
    room = new Room(state);
    room.webSocketMessage(ws, first);
    expect(op).toBe(2);
    expect(current).toBe(B.lamp);
    expect(unpack(ws.send.mock.lastCall[0])).toMatchObject({ type: "reject", seq: 1, block: B.lamp, op: 2 });
    room.webSocketMessage(ws, packEdit({ ...change, seq: 3 }));
    expect(op).toBe(3);
    expect(current).toBe(B.brick);
  });

  it("closes a flood before it can trigger terrain work for every rejected edit", () => {
    const ws = {
      readyState: 1,
      deserializeAttachment: () => ({ slot: 1, character: { username: "Peach" } }),
      serializeAttachment: vi.fn(),
      send: vi.fn(),
      close: vi.fn(),
    };
    const sql = { exec: vi.fn(() => ({ one: () => ({ op: 0 }), toArray: () => [] })) };
    const room = new Room({ storage: { sql }, getWebSockets: () => [ws] });
    room.clients.get(ws).edit = () => false;
    sql.exec.mockClear();
    room.webSocketMessage(ws, packEdit({ ...change, seq: 1 }));
    expect(ws.close).toHaveBeenCalledWith(1008, "Too many edits");
    expect(sql.exec).not.toHaveBeenCalled();
  });

  it("groups motion in a busy room without echo, loss or poses after a leave", () => {
    const peers = Array.from({ length: 50 }, (_, index) => ({
      readyState: 1,
      messages: [],
      deserializeAttachment: () => ({ slot: index + 1, character: { username: `P${index}` } }),
      send(message) { this.messages.push(message); },
    }));
    const sql = { exec: () => ({ one: () => ({ op: 0 }) }) };
    const room = new Room({ storage: { sql }, getWebSockets: () => peers });
    const move = packMove({ x: 2, y: 48, z: 4, yaw: 0, pitch: 0 }, true);
    // Read after delivery to catch buffer reuse between recipients.
    const read = (message) => typeof message === "string" ? JSON.parse(message) : unpack(message);
    vi.useFakeTimers();
    try {
      room.webSocketMessage(peers[0], move);
      room.webSocketMessage(peers[1], move);
      room.webSocketMessage(peers[0], move);
      vi.advanceTimersByTime(10);
      expect(peers[0].messages.map(read)).toMatchObject([{ type: "pose", slot: 2 }]);
      expect(peers[2].messages.map(read)).toMatchObject([{ type: "poses", poses: [{ slot: 1 }, { slot: 2 }, { slot: 1 }] }]);
      room.webSocketMessage(peers[0], move);
      room.webSocketClose(peers[0]);
      vi.advanceTimersByTime(50);
      expect(peers[2].messages.slice(1).map(read)).toMatchObject([{ type: "pose", slot: 1 }, { type: "leave", slot: 1 }]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("disables the owner path when the secret is absent and declines the old wire version", async () => {
    const reset = new Request("http://localhost/admin/reset", { method: "POST" });
    expect((await relay.fetch(reset, {})).status).toBe(403);
    expect((await relay.fetch(new Request("http://localhost/party/world"), {})).status).toBe(426);
  });
});
