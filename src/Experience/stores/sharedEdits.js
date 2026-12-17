// One visible overlay per column, backed by ordered confirmations and local predictions.
import { blocks } from "../../voxel/blocks.js";
import { columnKey, indexOf, inside } from "../../voxel/chunk.js";
import { overlapsPlayer } from "../../voxel/physics.js";
import { generateColumn } from "../../voxel/worldgen.js";

const TIMEOUT_MS = 3000;

/** Turn a signed world address into the same sparse key the mesh jobs consume. */
function cell(x, y, z, block) {
  return { x, y, z, block, key: columnKey(x >> 4, z >> 4), idx: indexOf(x, y, z) };
}

/** Apply predictions before transport. Never wait for a column or an acknowledgement. */
export function sharedEdits(game) {
  const confirmed = new Map();
  const through = new Map();
  const pending = new Map();
  let sequence = 0;
  let epoch = -1;

  /** Change collision and picking immediately. A prior mesh job may still be in flight. */
  function write({ x, y, z }, block, bulk = false) {
    if (game.world.setBlock(x, y, z, block)) {
      if (block && overlapsPlayer(x, y, z, game.player)) game.checkSpawn = true;
      if (!bulk) game.stream.changed(x, y, z);
    } else if (!bulk) game.stream.invalidate(x >> 4, z >> 4);
  }

  /** Air is a real override. Only an absent value restores the procedural base. */
  function show(change, block) {
    const { key, idx, x, z } = change;
    const visible = game.edits.get(key) ?? new Map();
    if (visible.get(idx) === block) return;
    if (block === undefined) {
      visible.delete(idx);
      if (!visible.size) game.edits.delete(key);
      block = generateColumn(x >> 4, z >> 4).blocks[idx];
    } else {
      visible.set(idx, block);
      game.edits.set(key, visible);
    }
    write(change, block);
  }

  /** A later prediction on the same cell wins over any echo or rejection. */
  function reconcile(change) {
    let block = confirmed.get(change.key)?.get(change.idx)?.block;
    for (const item of pending.values()) {
      if (item.key === change.key && item.idx === change.idx) block = item.block;
    }
    show(change, block);
  }

  /** Offline changes last for this solo visit, not as a queue of stale network writes. */
  function local(x, y, z, block, online, now) {
    const change = cell(x, y, z, block);
    change.seq = sequence = (sequence + 1) >>> 0;
    if (online) {
      change.expires = now + TIMEOUT_MS;
      pending.set(change.seq, change);
    }
    show(change, block);
    return change;
  }

  /** Operation order is global. An older result can still settle its sender's prediction. */
  function receive(data, ownSlot) {
    const { x, y, z, block, slot, seq, op } = data;
    if (!inside(x, y, z) || !blocks[block] || op < epoch) return;
    // A rejection does not advance the room clock. It can share a reset's revision.
    if (op === epoch && data.type !== "reject") return;
    const change = cell(x, y, z, block);
    const { key, idx } = change;
    if (!game.stream.entries.has(key)) return;
    if (slot === ownSlot) pending.delete(seq);
    const column = confirmed.get(key) ?? new Map();
    if (op > (through.get(key) ?? -1) && op > (column.get(idx)?.op ?? -1)) {
      column.set(idx, { op, block });
      confirmed.set(key, column);
    }
    reconcile(change);
  }

  /** Apply a complete baseline in one mesh revision, retaining newer operations and predictions. */
  function snapshot({ cx, cz, rows, op }) {
    const key = columnKey(cx, cz);
    if (!game.stream.entries.has(key) || op < epoch || op < (through.get(key) ?? -1)) return;
    const column = new Map();
    for (const { idx, block } of rows) {
      if (!blocks[block]) return;
      column.set(idx, { op, block });
    }
    for (const [idx, entry] of confirmed.get(key) ?? []) {
      if (entry.op > op) column.set(idx, entry);
    }
    through.set(key, op);
    if (column.size) confirmed.set(key, column);
    else confirmed.delete(key);
    const next = new Map();
    for (const [idx, entry] of column) next.set(idx, entry.block);
    for (const item of pending.values()) {
      if (item.key === key) next.set(item.idx, item.block);
    }
    const previous = game.edits.get(key);
    if (!previous && !next.size) return;
    if (next.size) game.edits.set(key, next);
    else game.edits.delete(key);
    let base;
    let dirty = false;
    for (const idx of new Set([...(previous?.keys() ?? []), ...next.keys()])) {
      const block = next.get(idx);
      if (previous?.get(idx) === block) continue;
      if (block === undefined) base ??= generateColumn(cx, cz).blocks;
      write({ x: cx * 16 + (idx & 15), y: idx >> 8, z: cz * 16 + ((idx >> 4) & 15) }, block ?? base[idx], true);
      dirty = true;
    }
    if (dirty) game.stream.invalidate(cx, cz);
  }

  /** Evict remote data with its column. A later visit requests a fresh baseline. */
  function forget(key) {
    confirmed.delete(key);
    through.delete(key);
    game.edits.delete(key);
    for (const change of pending.values()) {
      if (change.key === key) pending.delete(change.seq);
    }
  }

  /** Unconfirmed operations must not survive a silent socket or a lost acknowledgement. */
  function expire(now) {
    let expired = 0;
    for (const change of pending.values()) {
      if (change.expires > now) continue;
      pending.delete(change.seq);
      reconcile(change);
      expired++;
    }
    return expired;
  }

  /** Discard old sequence fences on reconnect, but keep the visible grid until replies arrive. */
  function reconnect() {
    through.clear();
    confirmed.clear();
    epoch = -1;
    for (const key of game.edits.keys()) {
      if (!game.stream.entries.has(key)) forget(key);
    }
  }

  /** Restore every resident base and fence off replies from the previous epoch. */
  function reset(op) {
    if (op <= epoch) return;
    epoch = op;
    pending.clear();
    for (const { cx, cz } of game.stream.entries.values()) snapshot({ cx, cz, rows: [], op });
  }

  return { local, receive, snapshot, forget, expire, reconnect, reset };
}
