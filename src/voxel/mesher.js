// Greedy section mesher. Coordinates use half blocks so stairs and slabs stay exact.
import { blocks, occludes, CUTOUT } from "./blocks.js";
import { HEIGHT, indexOf } from "./chunk.js";

const edge = 18;
const steps = [1, edge * edge, edge];
const cells = new Uint8Array(edge ** 3);
const lights = new Uint8Array(edge ** 3);
const mask = new Uint32Array(256);
const corners = new Uint32Array(256);
const partial = new Uint16Array(4096);

/** Read a one-block halo once, not for each of the 24 corners of a cube. */
function readVolume(world, cx, cy, cz) {
  let count = 0;
  for (let z = -1; z <= 16; z++) {
    for (let x = -1; x <= 16; x++) {
      const column = world.getColumn(cx + (x >> 4), cz + (z >> 4));
      let p = (z + 1) * edge + x + 1;
      for (let y = -1; y <= 16; y++, p += steps[1]) {
        const wy = cy * 16 + y;
        const i = indexOf(x, wy, z);
        const valid = column && wy >= 0 && wy < HEIGHT;
        const id = valid ? column.blocks[i] : 0;
        cells[p] = id;
        lights[p] = valid ? column.light[i] : wy < 0 ? 0 : 240;
        if (id && blocks[id].shape !== "cube" && (x | y | z) >>> 4 === 0) {
          partial[count++] = indexOf(x, y, z);
        }
      }
    }
  }
  return count;
}

/** A diagonal cannot leak light through a pair of closed sides. */
function corner(origin, u, v) {
  const a = origin + u;
  const b = origin + v;
  const c = a + v;
  const sides = occludes[cells[a]] + occludes[cells[b]];
  const ao = sides === 2 ? 3 : sides + occludes[cells[c]];
  const direct = lights[origin];
  const left = occludes[cells[a]] ? direct : lights[a];
  const right = occludes[cells[b]] ? direct : lights[b];
  const diag = sides === 2 || occludes[cells[c]] ? direct : lights[c];
  const sky = ((direct >> 4) + (left >> 4) + (right >> 4) + (diag >> 4) + 2) >> 2;
  const lamp = ((direct & 15) + (left & 15) + (right & 15) + (diag & 15) + 2) >> 2;
  return (ao << 8) | (sky << 4) | lamp;
}

/** Two words: XYZ (6 bits each), face, layer, AO; then sky and lamp nibbles. */
function vertex(out, position, face, layer, ao, light) {
  const xyz = position[0] * 2 | (position[1] * 2 << 6) | (position[2] * 2 << 12);
  out.push(xyz | (face << 18) | (layer << 21) | (ao << 29), light & 255);
}

/** Emit winding in the outward direction; rotate the split to soften AO diagonals. */
function quad(out, face, layer, start, width, height, ao, light) {
  const d = face >> 1;
  const u = (d + 1) % 3;
  const v = (d + 2) % 3;
  const minU = start[u];
  const minV = start[v];
  const flip = (ao & 3) + ((ao >> 4) & 3) > ((ao >> 2) & 3) + (ao >> 6);
  for (let n = 0; n < 4; n++) {
    const k = ((face & 1 ? n : -n) + (flip ? 1 : 0)) & 3;
    start[u] = minU + (k === 1 || k === 2 ? width : 0);
    start[v] = minV + (k >= 2 ? height : 0);
    vertex(out, start, face, layer, (ao >> (k * 2)) & 3, light >>> (k * 8));
  }
}

/** Coalesce a slice only where material, AO and all four light samples match. */
function merge(outputs, face, slice) {
  const d = face >> 1;
  const point = [0, 0, 0];
  point[d] = slice + (face & 1);
  for (let i = 0; i < 256; i++) {
    const key = mask[i];
    if (!key) continue;
    const light = corners[i];
    const a = i & 15;
    const b = i >> 4;
    let w = 1;
    while (a + w < 16 && mask[i + w] === key && corners[i + w] === light) w++;
    let h = 1;
    rows: while (b + h < 16) {
      const row = i + h * 16;
      for (let j = row; j < row + w; j++) {
        if (mask[j] !== key || corners[j] !== light) break rows;
      }
      h++;
    }
    for (let k = i; k < i + h * 16; k += 16) mask.fill(0, k, k + w);
    const block = blocks[key & 255];
    point[(d + 1) % 3] = a;
    point[(d + 2) % 3] = b;
    quad(outputs[block.pass], face, block.faces[face], point, w, h, key >> 8, light);
    i += w - 1;
  }
}

/** Fill one mask for each direction. Ignore hidden faces, including glass against glass. */
function cubes(outputs, face) {
  const d = face >> 1;
  const du = steps[(d + 1) % 3];
  const dv = steps[(d + 2) % 3];
  const normal = face & 1 ? steps[d] : -steps[d];
  for (let slice = 0; slice < 16; slice++) {
    const base = 1 + edge + edge * edge + slice * steps[d];
    let visible = false;
    let i = 0;
    for (let v = 0; v < 16; v++) {
      let p = base + v * dv;
      for (let u = 0; u < 16; u++, p += du, i++) {
        const id = cells[p];
        if (!id) continue;
        const air = p + normal;
        const other = cells[air];
        if (other === id || occludes[other] || blocks[id].shape !== "cube") continue;
        const a = corner(air, -du, -dv);
        const b = corner(air, du, -dv);
        const c = corner(air, du, dv);
        const e = corner(air, -du, dv);
        mask[i] = id | (a & 768) | ((b & 768) << 2) | ((c & 768) << 4) | ((e & 768) << 6);
        corners[i] = (a & 255) | ((b & 255) << 8) | ((c & 255) << 16) | (e << 24);
        visible = true;
      }
    }
    if (visible) merge(outputs, face, slice);
  }
}

/** Slabs, two-tread stairs and crossed plants do not participate in full-face merges. */
function detail(outputs, cell) {
  const x = cell & 15;
  const z = (cell >> 4) & 15;
  const y = cell >> 8;
  const p = 1 + x + (z + 1) * edge + (y + 1) * edge * edge;
  const block = blocks[cells[p]];
  const light = lights[p];
  if (block.shape === "cross") {
    for (let f = 6; f <= 7; f++) {
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        vertex(outputs[CUTOUT], [x + a, y + b, z + (f === 6 ? a : 1 - a)], f, block.faces[0], 0, light);
      }
    }
    return;
  }
  for (const box of block.boxes) {
    for (let f = 0; f < 6; f++) {
      const d = f >> 1;
      const u = (d + 1) % 3;
      const v = (d + 2) % 3;
      const plane = box[d + (f & 1 ? 3 : 0)];
      if (f === 2 && plane === 0.5) continue;
      if (plane === (f & 1) && occludes[cells[p + (f & 1 ? 1 : -1) * steps[d]]]) continue;
      const point = [x + box[0], y + box[1], z + box[2]];
      if (f & 1) point[d] += plane - box[d];
      quad(outputs[block.pass], f, block.faces[f], point, box[u + 3] - box[u], box[v + 3] - box[v],
        0, light * 0x01010101);
    }
  }
}

/** Each pass is a list of quads. Index buffers are shared on the GPU. */
export function meshSection(world, cx, cy, cz) {
  const count = readVolume(world, cx, cy, cz);
  const outputs = [[], [], []];
  for (let face = 0; face < 6; face++) cubes(outputs, face);
  for (let i = 0; i < count; i++) detail(outputs, partial[i]);
  return outputs.map((vertices) => new Uint32Array(vertices));
}
