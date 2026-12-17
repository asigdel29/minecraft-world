// One live park. SQLite owns the order of edits; sockets own presence.
/* global WebSocketPair */
import {
  POSE_BATCH_LIMIT, ROOM, VERSION, clampChat, packColumn, packEdit, packMove, packPing, packReset, parseMessage, unpack,
} from "./src/Experience/stores/multiplayerProtocol.js";
import { sanitizeCharacterUpdate } from "./src/Experience/stores/characterValidation.js";
import { blocks } from "./src/voxel/blocks.js";
import { BORDER, HEIGHT, indexOf, inside } from "./src/voxel/chunk.js";
import { overlapsPlayer } from "./src/voxel/physics.js";
import { isProtected } from "./src/voxel/protectedCells.js";
import { generateColumn } from "./src/voxel/worldgen.js";

/** Compare fixed-size digests. An unconfigured room never accepts a reset. */
async function authorized(request, token) {
  const header = request.headers.get("Authorization");
  if (!token || !header?.startsWith("Bearer ")) return false;
  const digest = (value) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const [actual, expected] = await Promise.all([digest(header.slice(7)), digest(token)]);
  return crypto.subtle.timingSafeEqual(actual, expected);
}

export default {
  /** Route only the shared protocol and the owner operation to the room. */
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/admin/reset") {
      if (request.method !== "POST") return new Response("POST required", { status: 405 });
      if (!await authorized(request, env.ADMIN_TOKEN)) return new Response("Forbidden", { status: 403 });
    } else if (url.pathname === `/party/${ROOM}`) {
      if (url.searchParams.get("v") !== String(VERSION) || request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected a v2 WebSocket", { status: 426 });
      }
    } else {
      return new Response("Park relay v2", { status: url.pathname === "/" ? 200 : 404 });
    }
    return env.ROOM.get(env.ROOM.idFromName(ROOM)).fetch(request);
  },
};

/** Bound bursts without waiting for a timer to refill the allowance. */
export function bucket(rate = 20, burst = 40) {
  let balance = burst;
  let last = 0;
  return (now) => {
    balance = Math.min(burst, balance + Math.max(0, now - last) * rate / 1000);
    last = Math.max(last, now);
    if (balance < 1) return false;
    balance--;
    return true;
  };
}

/** A visitor can change the house but not a print, its wall or another visitor's space. */
export function validEdit({ x, y, z, block }, peers) {
  if (![x, y, z, block].every(Number.isInteger) || !inside(x, y, z) || !blocks[block] ||
      isProtected(x, y, z)) return false;
  if (block) {
    for (const peer of peers) {
      if (peer.position && overlapsPlayer(x, y, z, peer.position)) return false;
    }
  }
  return true;
}

/** Construct transient counters on join or after an idle room wakes. */
function visitor(slot, character, sequence) {
  return {
    slot, character, sequence, edit: bucket(), move: bucket(30, 60),
    text: bucket(2, 8), query: bucket(120, 1024), ping: bucket(1, 4),
  };
}

/** A serialized turn contains the SQL write and broadcast with no intervening await. */
export class Room {
  /** Restore only open sockets, never a stored record of past visitors. */
  constructor(state) {
    this.state = state;
    this.clients = new Map();
    this.slots = new Set();
    this.motion = [];
    this.sql = state.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS edits (
      cx INTEGER NOT NULL, cz INTEGER NOT NULL, idx INTEGER NOT NULL,
      block INTEGER NOT NULL, op INTEGER NOT NULL, PRIMARY KEY (cx, cz, idx)
    ) WITHOUT ROWID`);
    this.sql.exec("CREATE INDEX IF NOT EXISTS edit_order ON edits(op)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS epoch (id INTEGER PRIMARY KEY, op INTEGER NOT NULL)");
    this.epoch = this.sql.exec("SELECT max(op) AS op FROM epoch").one().op ?? 0;
    this.op = Math.max(this.epoch, this.sql.exec("SELECT max(op) AS op FROM edits").one().op ?? 0);
    for (const ws of state.getWebSockets()) {
      const saved = ws.deserializeAttachment();
      if (saved?.slot && ws.readyState === 1) {
        this.slots.add(saved.slot);
        this.clients.set(ws, visitor(saved.slot, saved.character, saved.sequence));
      }
    }
  }

  /** An epoch retires the previous overlay without a bulk delete or a new terrain seed. */
  fetch(request) {
    if (request.method === "POST" && new URL(request.url).pathname === "/admin/reset") {
      this.sql.exec("INSERT OR REPLACE INTO epoch (id, op) VALUES (1, ?)", this.op + 1);
      this.epoch = ++this.op;
      this.broadcast(packReset(this.op));
      return new Response(null, { status: 204 });
    }
    let slot = 1;
    while (this.slots.has(slot)) slot++;
    if (slot > 65535) return new Response("Park full", { status: 503 });
    const [client, ws] = Object.values(new WebSocketPair());
    this.state.acceptWebSocket(ws);
    ws.serializeAttachment({ slot });
    this.slots.add(slot);
    this.clients.set(ws, visitor(slot));
    return new Response(null, { status: 101, webSocket: client });
  }

  /** A closing socket must not interrupt delivery to the rest of the room. */
  broadcast(message, exclude) {
    for (const [ws, peer] of this.clients) {
      if (ws === exclude || !peer.character || ws.readyState !== 1) continue;
      try {
        const payload = typeof message === "function" ? message(ws) : message;
        if (payload) ws.send(payload);
      } catch {
        // Socket already gone — the close handler will clean up.
      }
    }
  }

  /** Bound the number of socket writes in a busy room without dropping any samples. */
  move(ws, packet) {
    if (this.clients.size < 32) return this.broadcast(packet, ws);
    this.motion.push({ ws, bytes: new Uint8Array(packet) });
    if (this.motion.length === 1) this.flushTimer = setTimeout(() => this.flushMotion(), 8);
    if (this.motion.length === POSE_BATCH_LIMIT) this.flushMotion();
  }

  /** One ordered message per recipient, without their own poses. Edits never wait for this timer. */
  flushMotion() {
    const batch = this.motion;
    if (!batch.length) return;
    clearTimeout(this.flushTimer);
    const buffer = new Uint8Array(batch.length * batch[0].bytes.length);
    this.broadcast((recipient) => {
      let size = 0;
      for (const { ws, bytes } of batch) {
        if (ws === recipient) continue;
        buffer.set(bytes, size);
        size += bytes.length;
      }
      // The transport can retain the bytes until after the next recipient's send.
      return size ? buffer.slice(0, size) : null;
    });
    batch.length = 0;
  }

  /** Use the socket's identity for chat and profile changes. */
  presence(ws, peer, data) {
    const { slot } = peer;
    if (data?.type === "join" && data.version === VERSION) {
      const first = !peer.character;
      if (first) this.flushMotion();
      const character = sanitizeCharacterUpdate(data.character);
      if (!character.username) character.username = `Guest ${slot}`;
      peer.character = character;
      ws.serializeAttachment({ slot, character, sequence: peer.sequence });
      const join = { type: "join", slot, character, version: VERSION };
      ws.send(JSON.stringify({ ...join, self: true }));
      if (first) {
        for (const [other, existing] of this.clients) {
          if (other === ws || !existing.character) continue;
          ws.send(JSON.stringify({
            type: "join", slot: existing.slot, character: existing.character, present: true,
          }));
        }
      }
      this.broadcast(JSON.stringify(join), ws);
    } else if (data?.type === "chat" && peer.character) {
      const text = clampChat(data.text).trim();
      if (text) this.broadcast(JSON.stringify({ type: "chat", slot, text, username: peer.character.username }));
    }
  }

  /** Reject with the authoritative value, including terrain for a cell with no prior edit. */
  edit(ws, peer, change, now) {
    if (!peer.edit(now)) {
      ws.close(1008, "Too many edits");
      return;
    }
    const { x, y, z, block } = change;
    // Serial arithmetic permits uint32 wrap, but never replays an older socket operation.
    const advance = (change.seq - peer.sequence) >>> 0;
    const fresh = peer.sequence === undefined || (advance > 0 && advance < 0x80000000);
    if (fresh) {
      peer.sequence = change.seq;
      ws.serializeAttachment({ slot: peer.slot, character: peer.character, sequence: peer.sequence });
    }
    const cx = x >> 4;
    const cz = z >> 4;
    const idx = indexOf(x, y, z);
    if (!fresh || !validEdit(change, this.clients.values())) {
      let current = 0;
      if (inside(x, y, z)) {
        const row = this.sql.exec("SELECT block FROM edits WHERE cx=? AND cz=? AND idx=? AND op>?",
          cx, cz, idx, this.epoch).toArray()[0];
        current = row?.block ?? generateColumn(cx, cz).blocks[idx];
      }
      ws.send(packEdit({ ...change, block: current }, peer.slot, this.op, true));
      return;
    }
    this.sql.exec("INSERT OR REPLACE INTO edits (cx, cz, idx, block, op) VALUES (?, ?, ?, ?, ?)",
      cx, cz, idx, block, this.op + 1);
    this.broadcast(packEdit(change, peer.slot, ++this.op));
  }

  /** Accept client frame kinds only. Motion never writes to storage. */
  webSocketMessage(ws, raw) {
    const peer = this.clients.get(ws);
    if (!peer) return;
    const now = Date.now();
    if (typeof raw === "string") {
      if (peer.text(now)) this.presence(ws, peer, parseMessage(raw));
      return;
    }
    if (!peer.character || raw.byteLength > 18) return;
    const data = unpack(raw);
    if (!data) return;
    if (data.type === "move" && peer.move(now)) {
      if (Math.abs(data.x) >= BORDER || Math.abs(data.z) >= BORDER || data.y < 0 ||
          data.y >= HEIGHT || Math.abs(data.pitch) > Math.PI / 2) return;
      peer.position = data;
      this.move(ws, packMove(data, data.walking, peer.slot, now));
    } else if (data.type === "edit") {
      this.edit(ws, peer, data, now);
    } else if (data.type === "ping" && peer.ping(now)) {
      ws.send(packPing(data.sent, now));
    } else if (data.type === "query") {
      const { cx, cz } = data;
      if (!inside(cx * 16, 0, cz * 16)) return;
      if (!peer.query(now)) return ws.close(1008, "Too many column requests");
      const rows = this.sql.exec("SELECT idx, block FROM edits WHERE cx=? AND cz=? AND op>?",
        cx, cz, this.epoch).toArray();
      ws.send(packColumn(cx, cz, this.op, rows));
    }
  }

  /** Release a live slot once, even when an error also triggers a close. */
  webSocketClose(ws) {
    const peer = this.clients.get(ws);
    if (!peer) return;
    this.flushMotion();
    if (ws.readyState === 2) ws.close(1000, "Left the park");
    this.slots.delete(peer.slot);
    this.clients.delete(ws);
    if (peer.character) {
      this.broadcast(JSON.stringify({ type: "leave", slot: peer.slot, username: peer.character.username }));
    }
  }

  /** Do not leave an avatar behind after a transport failure. */
  webSocketError(ws) {
    this.webSocketClose(ws);
  }
}
