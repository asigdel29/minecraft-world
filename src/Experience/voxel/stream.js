// Column residency and mesh lifetime. The render loop never waits for a background job.
import { BufferAttribute, BufferGeometry, Mesh, Sphere, Vector3 } from "three";
import { BORDER, column, columnKey } from "../../voxel/chunk.js";
import { meshSection } from "../../voxel/mesher.js";
import { terrainMaterials } from "./material.js";

const UPLOAD_MS = 1.5;
const bounds = new Sphere(new Vector3(8, 8, 8), Math.sqrt(192));
let indices = new Uint16Array();

/** Reuse the quad pattern, but give each geometry an independent GPU lifetime. */
function quadIndices(count) {
  if (count > indices.length) {
    const size = Math.max(count, 6144);
    indices = size > 98304 ? new Uint32Array(size) : new Uint16Array(size);
    for (let i = 0, v = 0; i < size; i += 6, v += 4) {
      indices[i] = v;
      indices[i + 1] = indices[i + 4] = v + 1;
      indices[i + 2] = indices[i + 3] = v + 3;
      indices[i + 5] = v + 2;
    }
  }
  return new BufferAttribute(indices.subarray(0, count), 1);
}

/** Create space for one mesh per nonempty pass; Three sorts blended sections by depth. */
function replaceSection(root, materials, entry, cy, passes) {
  const current = entry.sections[cy] ??= [];
  for (const mesh of current) {
    root.remove(mesh);
    mesh.geometry.dispose();
  }
  current.length = 0;
  if (!passes) return;
  passes.forEach((data, pass) => {
    if (!data.length) return;
    const geometry = new BufferGeometry();
    geometry.setAttribute("voxel", new BufferAttribute(data, 2));
    geometry.setIndex(quadIndices(data.length / 8 * 6));
    geometry.boundingSphere = bounds;
    const mesh = new Mesh(geometry, materials.passes[pass]);
    mesh.position.set(entry.cx * 16, cy * 16, entry.cz * 16);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    current.push(mesh);
    root.add(mesh);
  });
}

/** Keep a nearest-first queue with one outstanding job per thread and column. */
export function createStream(root, game, onError) {
  const { world, edits } = game;
  const materials = terrainMaterials();
  const entries = new Map();
  const uploads = [];
  const queued = new Set();
  const pool = [];
  let centerX;
  let centerZ;
  let radius;
  let stopped = false;

  /** A version check also rejects replies for an earlier visit to the same column. */
  function current(entry, revision) {
    return entries.get(entry.key) === entry && entry.revision === revision;
  }

  /** Only copy sparse edits in the light halo into the job. */
  function dispatch() {
    for (const slot of pool) {
      if (!queued.size || stopped) break;
      if (slot.job) continue;
      let next;
      for (const entry of queued) {
        if (!entry.busy && (!next || entry.priority < next.priority)) next = entry;
      }
      if (!next) break;
      queued.delete(next);
      next.busy = true;
      const { cx, cz, revision } = next;
      const changes = new Map();
      for (let x = cx - 1; x <= cx + 1; x++) {
        for (let z = cz - 1; z <= cz + 1; z++) {
          const key = columnKey(x, z);
          if (edits.has(key)) changes.set(key, edits.get(key));
        }
      }
      slot.job = { entry: next, revision };
      slot.thread.postMessage({ cx, cz, edits: changes });
    }
  }

  /** A failed module load must not leave a permanent loading screen. */
  function fail() {
    if (stopped) return;
    stopped = true;
    for (const slot of pool) slot.thread.terminate();
    onError("The park could not load. Reload the page to try again.");
  }

  try {
    const count = Math.max(1, Math.min((navigator.hardwareConcurrency || 2) - 1, 4));
    for (let i = 0; i < count; i++) {
      const thread = new Worker(new URL("./build.worker.js", import.meta.url), { type: "module" });
      const slot = { thread, job: null };
      pool.push(slot);
      thread.onerror = fail;
      thread.onmessage = ({ data }) => {
        const { entry, revision } = slot.job;
        slot.job = null;
        entry.busy = false;
        if (current(entry, revision)) uploads.push({ entry, revision, data });
        dispatch();
      };
    }
  } catch {
    fail();
  }

  /** Unload collision and GPU resources together when the player leaves a column behind. */
  function unload(entry) {
    queued.delete(entry);
    entries.delete(entry.key);
    game.network?.forget(entry.key);
    world.remove(entry.cx, entry.cz);
    for (const section of entry.sections) {
      for (const mesh of section ?? []) {
        root.remove(mesh);
        mesh.geometry.dispose();
      }
    }
  }

  /** Change the resident disc only at a column crossing or an options change. */
  function move(cx, cz, distance) {
    if (cx === centerX && cz === centerZ && radius === distance) return;
    centerX = cx;
    centerZ = cz;
    radius = distance;
    for (const entry of entries.values()) {
      if ((entry.cx - cx) ** 2 + (entry.cz - cz) ** 2 > radius ** 2) unload(entry);
    }
    for (let x = cx - radius; x <= cx + radius; x++) {
      for (let z = cz - radius; z <= cz + radius; z++) {
        const d = (x - cx) ** 2 + (z - cz) ** 2;
        if (d > radius ** 2 || x < -BORDER / 16 || x >= BORDER / 16 ||
            z < -BORDER / 16 || z >= BORDER / 16) continue;
        const key = columnKey(x, z);
        const existing = entries.get(key);
        if (existing) {
          existing.priority = d;
          continue;
        }
        const entry = { key, cx: x, cz: z, priority: d, revision: 0, sections: [] };
        entries.set(key, entry);
        queued.add(entry);
        game.network?.request(x, z);
      }
    }
    dispatch();
  }

  /** Refresh halo light asynchronously, even if a previous reply is still in flight. */
  function invalidate(cx, cz) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      for (let z = cz - 1; z <= cz + 1; z++) {
        const entry = entries.get(columnKey(x, z));
        if (!entry) continue;
        entry.revision++;
        entry.priority = x === cx && z === cz ? -2 : -1;
        queued.add(entry);
      }
    }
  }

  /** Show edits before the next draw, including newly exposed faces across seams. */
  function changed(x, y, z) {
    const cx = x >> 4;
    const cy = y >> 4;
    const cz = z >> 4;
    invalidate(cx, cz);
    function remesh(a, b, c) {
      const entry = entries.get(columnKey(a, c));
      if (b < 0 || b >= 8 || !entry || !world.getColumn(a, c)) return;
      replaceSection(root, materials, entry, b, meshSection(world, a, b, c));
    }
    remesh(cx, cy, cz);
    if (!(x & 15)) remesh(cx - 1, cy, cz);
    if ((x & 15) === 15) remesh(cx + 1, cy, cz);
    if (!(y & 15)) remesh(cx, cy - 1, cz);
    if ((y & 15) === 15) remesh(cx, cy + 1, cz);
    if (!(z & 15)) remesh(cx, cy, cz - 1);
    if ((z & 15) === 15) remesh(cx, cy, cz + 1);
  }

  /** Limit new geometry per frame and expose the remaining queue to the debug HUD. */
  function update(cx, cz, distance) {
    move(cx, cz, distance);
    dispatch();
    const deadline = performance.now() + UPLOAD_MS;
    let bytes = 0;
    while (uploads.length && performance.now() < deadline && bytes < 192 * 1024) {
      const { entry, revision, data } = uploads.shift();
      if (!current(entry, revision)) continue;
      world.add(column(data.cx, data.cz, data.blocks, data.light));
      data.meshes.forEach((passes, cy) => {
        if (passes) for (const vertices of passes) bytes += vertices.byteLength;
        if (passes || entry.sections[cy]) replaceSection(root, materials, entry, cy, passes);
      });
    }
    const { daylight, farEdge, horizon } = materials.uniforms;
    daylight.value = game.day;
    horizon.value.copy(game.horizon);
    farEdge.value = Math.max(34, (radius - 0.65) * 16);
    game.queued = (uploads.length + queued.size + pool.filter((slot) => slot.job).length) * 8;
  }

  /** Release both in-flight work and any buffers that have reached the renderer. */
  function dispose() {
    stopped = true;
    for (const { thread } of pool) thread.terminate();
    for (const entry of entries.values()) unload(entry);
    materials.dispose();
  }

  return { update, changed, invalidate, entries, dispose };
}
