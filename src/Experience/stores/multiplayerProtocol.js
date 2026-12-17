// Shared v2 wire format. Numeric fields are little-endian; only presence and chat use JSON.
import { VOLUME } from "../../voxel/chunk.js";

export const ROOM = "world";
export const VERSION = 2;
export const SEND_INTERVAL = 50;
export const PING_INTERVAL = 2000;
export const POSE_BATCH_LIMIT = 128;

// Longest chat message kept, and how many activity-log entries to retain.
export const MAX_CHAT_LENGTH = 120;
export const ACTIVITY_LOG_CAP = 50;

/** Slots belong to live sockets, not persistent browser ids. Only loopback uses plain ws. */
export const roomUrl = (host) => {
  if (!host) return null;
  const protocol = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ? "ws" : "wss";
  return `${protocol}://${host}/party/${ROOM}?v=${VERSION}`;
};

/**
 * Parse an inbound socket frame into an object, returning null for anything that
 * is not valid JSON. Peer frames are untrusted, so a malformed payload must
 * never throw out of the message handler.
 */
export const parseMessage = (raw) => {
  if (typeof raw !== "string" || raw.length > 2048) return null;
  try {
    const data = JSON.parse(raw);
    return data && typeof data === "object" && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
};

/**
 * Throttle gate for outbound state: true when at least `interval` ms have passed
 * since `lastSent`. Kept pure (clock passed in) so it can be tested directly.
 */
export const shouldSend = (now, lastSent, interval = SEND_INTERVAL) =>
  now - lastSent >= interval;

/**
 * Cap a chat string to MAX_CHAT_LENGTH. Peer text is untrusted, so an overlong
 * (or non-string) payload must never reach the log or a speech bubble unbounded.
 * Rendering still escapes it — this only bounds length.
 */
export const clampChat = (text, max = MAX_CHAT_LENGTH) =>
  typeof text === "string" ? text.slice(0, max) : "";

/** Build a chat envelope with the text already length-capped. */
export const chatEnvelope = (username, text) => ({
  type: "chat",
  username,
  text: clampChat(text),
});

/**
 * Append an entry to the activity log, retaining only the most recent `cap`
 * entries so the log can never grow without bound.
 */
export const appendLog = (log, entry, cap = ACTIVITY_LOG_CAP) =>
  [...log, entry].slice(-cap);

const kinds = ["", "move", "pose", "edit", "ack", "reject", "query", "column", "ping", "pong", "reset"];
const sizes = [0, 18, 28, 11, 21, 21, 3, 11, 9, 17, 9];
const radians = Math.PI / 32767;

/** Give every frame an unambiguous direction and size. */
function frame(type, extra = 0) {
  const id = kinds.indexOf(type);
  const view = new DataView(new ArrayBuffer(sizes[id] + extra));
  view.setUint8(0, id);
  return view;
}

/** A client sends only its pose. The relay supplies the sender and time. */
export function packMove(p, walking, slot, time) {
  const v = frame(slot ? "pose" : "move");
  v.setFloat32(1, p.x, true);
  v.setFloat32(5, p.y, true);
  v.setFloat32(9, p.z, true);
  v.setInt16(13, Math.round(p.yaw / radians), true);
  v.setInt16(15, Math.round(p.pitch / radians), true);
  v.setUint8(17, (walking ? 1 : 0) | (p.flying ? 2 : 0));
  if (slot) {
    v.setUint16(18, slot, true);
    v.setFloat64(20, time, true);
  }
  return v.buffer;
}

/** Preserve the sender sequence on both success and rejection to retire predictions. */
export function packEdit({ seq, x, y, z, block }, slot, op, rejected = false) {
  const v = frame(!slot ? "edit" : rejected ? "reject" : "ack");
  v.setUint32(1, seq, true);
  v.setInt16(5, x, true);
  v.setUint8(7, y);
  v.setInt16(8, z, true);
  v.setUint8(10, block);
  if (slot) {
    v.setUint16(11, slot, true);
    v.setFloat64(13, op, true);
  }
  return v.buffer;
}

/** A snapshot is a complete sparse column as of one global operation number. */
export function packColumn(cx, cz, op, rows) {
  const v = frame(rows ? "column" : "query", rows ? rows.length * 3 : 0);
  v.setInt8(1, cx);
  v.setInt8(2, cz);
  if (rows) {
    v.setFloat64(3, op, true);
    let offset = 11;
    for (const { idx, block } of rows) {
      v.setUint16(offset, idx, true);
      v.setUint8(offset + 2, block);
      offset += 3;
    }
  }
  return v.buffer;
}

/** Echo the sender clock alongside the room clock for an offset estimate. */
export function packPing(sent, time) {
  const v = frame(time === undefined ? "ping" : "pong");
  v.setFloat64(1, sent, true);
  if (time !== undefined) v.setFloat64(9, time, true);
  return v.buffer;
}

/** A reset advances the same operation sequence as edits. */
export function packReset(op) {
  const v = frame("reset");
  v.setFloat64(1, op, true);
  return v.buffer;
}

/** The relay never issues a negative or fractional revision. */
function validOp(op) {
  return Number.isSafeInteger(op) && op >= 0;
}

/** A pose has the same prefix as a move, followed by the slot and server clock. */
function readMotion(v, offset, type) {
  const flags = v.getUint8(offset + 17);
  const p = {
    type, x: v.getFloat32(offset + 1, true), y: v.getFloat32(offset + 5, true), z: v.getFloat32(offset + 9, true),
    yaw: v.getInt16(offset + 13, true) * radians, pitch: v.getInt16(offset + 15, true) * radians,
    walking: !!(flags & 1), flying: !!(flags & 2),
  };
  if (flags > 3 || !Number.isFinite(p.x + p.y + p.z)) return null;
  if (type === "move") return p;
  p.slot = v.getUint16(offset + 18, true);
  p.time = v.getFloat64(offset + 20, true);
  return Number.isFinite(p.time) ? p : null;
}

/** Accept buffers and byte slices. Check length before any multibyte read. */
export function unpack(raw) {
  if (!raw?.byteLength || raw.byteLength > 11 + VOLUME * 3) return null;
  if (!(raw instanceof ArrayBuffer) && !ArrayBuffer.isView(raw)) return null;
  const v = ArrayBuffer.isView(raw) ? new DataView(raw.buffer, raw.byteOffset, raw.byteLength) : new DataView(raw);
  const kind = v.getUint8(0);
  const type = kinds[kind];
  if (type === "pose" && v.byteLength > sizes[kind]) {
    const size = sizes[kind];
    if (v.byteLength % size || v.byteLength > POSE_BATCH_LIMIT * size) return null;
    const poses = [];
    for (let offset = 0; offset < v.byteLength; offset += size) {
      if (v.getUint8(offset) !== kind) return null;
      const pose = readMotion(v, offset, type);
      if (!pose) return null;
      poses.push(pose);
    }
    return { type: "poses", poses };
  }
  if (!type || (type === "column" ? v.byteLength < 11 || (v.byteLength - 11) % 3 : sizes[kind] !== v.byteLength)) {
    return null;
  }
  if (type === "move" || type === "pose") return readMotion(v, 0, type);
  if (type === "edit" || type === "ack" || type === "reject") {
    const edit = {
      type, seq: v.getUint32(1, true), x: v.getInt16(5, true), y: v.getUint8(7),
      z: v.getInt16(8, true), block: v.getUint8(10),
    };
    if (type === "edit") return edit;
    const op = v.getFloat64(13, true);
    return validOp(op) ? { ...edit, slot: v.getUint16(11, true), op } : null;
  }
  if (type === "query" || type === "column") {
    const cx = v.getInt8(1);
    const cz = v.getInt8(2);
    if (type === "query") return { type, cx, cz };
    const op = v.getFloat64(3, true);
    if (!validOp(op)) return null;
    const rows = [];
    for (let i = 11; i < v.byteLength; i += 3) {
      const idx = v.getUint16(i, true);
      if (idx >= VOLUME) return null;
      rows.push({ idx, block: v.getUint8(i + 2) });
    }
    return { type, cx, cz, op, rows };
  }
  const sent = v.getFloat64(1, true);
  if (type === "reset") return validOp(sent) ? { type, op: sent } : null;
  if (!Number.isFinite(sent)) return null;
  if (type === "ping") return { type, sent };
  const time = v.getFloat64(9, true);
  return Number.isFinite(time) ? { type, sent, time } : null;
}
