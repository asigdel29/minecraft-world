// Verify binary framing and the JSON control surface shared by both endpoints.
import { describe, it, expect } from "vitest";

import {
  ROOM,
  SEND_INTERVAL,
  MAX_CHAT_LENGTH,
  ACTIVITY_LOG_CAP,
  appendLog,
  chatEnvelope,
  clampChat,
  parseMessage,
  roomUrl,
  packColumn,
  packEdit,
  packMove,
  packPing,
  packReset,
  unpack,
  shouldSend,
} from "./multiplayerProtocol";

describe("roomUrl", () => {
  it("uses ws for a localhost dev host", () => {
    expect(roomUrl("localhost:1999")).toBe(`ws://localhost:1999/party/${ROOM}?v=2`);
    expect(roomUrl("127.0.0.1:8787")).toBe(`ws://127.0.0.1:8787/party/${ROOM}?v=2`);
  });

  it("uses wss for a deployed host", () => {
    expect(roomUrl("anu-minecraft-world.anubhavsigdel.workers.dev")).toBe(
      `wss://anu-minecraft-world.anubhavsigdel.workers.dev/party/${ROOM}?v=2`
    );
  });

  it("keeps nonlocal hosts on TLS", () => {
    expect(roomUrl("localhost.example.org")).toMatch(/^wss:/);
  });

  it("returns null for an empty host so the caller runs solo", () => {
    expect(roomUrl("")).toBeNull();
    expect(roomUrl(undefined)).toBeNull();
  });
});

describe("v2 frames", () => {
  const pose = { x: -21.25, y: 48, z: 511.5, yaw: -2.8, pitch: 0.94, flying: true };
  const edit = { seq: 9876, x: -512, y: 127, z: 511, block: 0 };
  const op = 2 ** 32 + 42;
  it("keeps the client move small and quantizes angles only", () => {
    const move = packMove(pose, true);
    expect(move.byteLength).toBe(18);
    expect(unpack(move)).toMatchObject({ type: "move", x: pose.x, walking: true, flying: true });
    const p = unpack(packMove(pose, false, 503, 1e12));
    expect(p).toMatchObject({ type: "pose", slot: 503, time: 1e12, walking: false });
    expect(p.yaw).toBeCloseTo(pose.yaw, 4);
    expect(p.pitch).toBeCloseTo(pose.pitch, 4);
  });

  it("decodes whole batches of server poses and rejects a partial or mixed batch", () => {
    const first = new Uint8Array(packMove(pose, true, 17, 1010));
    const second = new Uint8Array(packMove(pose, false, 25, 1013));
    const bytes = new Uint8Array([0, ...first, ...second]);
    expect(unpack(bytes.subarray(1))).toEqual({ type: "poses", poses: [unpack(first), unpack(second)] });
    expect(unpack(bytes.subarray(1, -1))).toBeNull();
    bytes[1 + first.length] = 1;
    expect(unpack(bytes.subarray(1))).toBeNull();
  });

  it("preserves air, negative coordinates, sequences and large operation numbers", () => {
    expect(unpack(packEdit(edit))).toEqual({ type: "edit", ...edit });
    expect(unpack(packEdit(edit, 3, op))).toEqual({ type: "ack", ...edit, slot: 3, op });
    expect(unpack(packEdit(edit, 3, op, true))).toMatchObject({ type: "reject", ...edit });
    const rows = [{ idx: 0, block: 0 }, { idx: 32767, block: 42 }];
    expect(unpack(packColumn(-32, 31, op, rows))).toEqual({ type: "column", cx: -32, cz: 31, op, rows });
    expect(unpack(packColumn(3, 1))).toEqual({ type: "query", cx: 3, cz: 1 });
    expect(unpack(packReset(op))).toEqual({ type: "reset", op });
  });

  it("respects the bounds of a sliced packet", () => {
    const bytes = new Uint8Array(20);
    bytes.set(new Uint8Array(packPing(5, 10)), 2);
    expect(unpack(bytes.subarray(2, 19))).toEqual({ type: "pong", sent: 5, time: 10 });
    expect(unpack(packPing(5))).toEqual({ type: "ping", sent: 5 });
    expect(unpack(bytes)).toBeNull();
  });

  it("rejects partial packets and tolerates arbitrary byte strings", () => {
    expect(unpack(packMove({ ...pose, x: NaN }, true))).toBeNull();
    expect(unpack(packEdit(edit).slice(0, -1))).toBeNull();
    expect(unpack(packColumn(0, 0, op, []).slice(0, 8))).toBeNull();
    let seed = 841;
    for (let n = 0; n < 2048; n++) {
      const data = Uint8Array.from({ length: n % 130 }, () => (seed = Math.imul(seed, 48271) + 1) >>> 24);
      if (data.length) data[0] = n % 12;
      expect(() => unpack(data)).not.toThrow();
    }
  });
});

describe("parseMessage", () => {
  it("parses a valid JSON object", () => {
    expect(parseMessage('{"type":"state","yaw":1}')).toEqual({
      type: "state",
      yaw: 1,
    });
  });

  it("returns null for malformed JSON", () => {
    expect(parseMessage("not json")).toBeNull();
  });

  it("returns null for non-object JSON (a bare number or null)", () => {
    expect(parseMessage("42")).toBeNull();
    expect(parseMessage("null")).toBeNull();
  });
});

describe("shouldSend", () => {
  it("blocks a send before the interval elapses", () => {
    expect(shouldSend(1000, 950, 100)).toBe(false);
  });

  it("allows a send once the interval has elapsed", () => {
    expect(shouldSend(1100, 1000, 100)).toBe(true);
  });

  it("defaults to the 20 Hz SEND_INTERVAL", () => {
    expect(SEND_INTERVAL).toBe(50);
    expect(shouldSend(SEND_INTERVAL, 0)).toBe(true);
    expect(shouldSend(SEND_INTERVAL - 1, 0)).toBe(false);
  });
});

describe("clampChat", () => {
  it("leaves a short message unchanged", () => {
    expect(clampChat("hello")).toBe("hello");
  });

  it("caps an overlong message at MAX_CHAT_LENGTH", () => {
    expect(clampChat("x".repeat(MAX_CHAT_LENGTH + 50))).toHaveLength(
      MAX_CHAT_LENGTH
    );
  });

  it("returns an empty string for non-strings", () => {
    expect(clampChat(undefined)).toBe("");
    expect(clampChat({ evil: true })).toBe("");
  });
});

describe("chatEnvelope", () => {
  it("builds a chat envelope with the text capped", () => {
    expect(chatEnvelope("visitor", "hi")).toEqual({
      type: "chat",
      username: "visitor",
      text: "hi",
    });
    expect(chatEnvelope("visitor", "y".repeat(MAX_CHAT_LENGTH + 1)).text).toHaveLength(
      MAX_CHAT_LENGTH
    );
  });
});

describe("appendLog", () => {
  it("appends an entry", () => {
    expect(appendLog([{ a: 1 }], { a: 2 })).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it("retains only the most recent entries up to the cap", () => {
    const start = Array.from({ length: ACTIVITY_LOG_CAP }, (_, i) => ({ i }));
    const next = appendLog(start, { i: 999 });
    expect(next).toHaveLength(ACTIVITY_LOG_CAP);
    expect(next[next.length - 1]).toEqual({ i: 999 });
    expect(next[0]).toEqual({ i: 1 }); // the oldest entry was dropped
  });
});
