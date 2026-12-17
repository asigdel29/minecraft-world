// Fixed 60 Hz box sweeps. Position is the centre of the player's feet.
import { blocks } from "./blocks.js";
import { BORDER, HEIGHT } from "./chunk.js";

export const DT = 1 / 60;
export const EYE = 1.62;
export const BODY = 1.8;
export const HALF = 0.3;
const STEP = 0.6;
const EPS = 1e-7;
const DRAG = Math.cbrt(0.98);
const FALL = 78.4;
// Three 60 Hz displacements must sum to the 0.42-block first displacement at 20 Hz.
const JUMP = (0.42 + FALL / 20) * 60 / (1 + DRAG + DRAG * DRAG) - FALL;

/** All transient movement state is reset on teleport. */
export function playerAt(x, y, z, yaw = 0, pitch = 0) {
  return { x, y, z, yaw, pitch, vy: 0, grounded: false, flying: false, coyote: 0, stride: 0 };
}

/** Reject a placement in any player's body, but allow contact at a face. */
export function overlapsPlayer(x, y, z, player) {
  return x < player.x + HALF - EPS && x + 1 > player.x - HALF + EPS &&
    z < player.z + HALF - EPS && z + 1 > player.z - HALF + EPS &&
    y < player.y + BODY - EPS && y + 1 > player.y + EPS;
}

/** Stand above changed terrain if another visitor built over the saved position. */
export function clearSpawn(world, p) {
  for (let y = Math.floor(p.y); y < p.y + BODY - EPS; y++) {
    for (let x = Math.floor(p.x - HALF + EPS); x < p.x + HALF - EPS; x++) {
      for (let z = Math.floor(p.z - HALF + EPS); z < p.z + HALF - EPS; z++) {
        const block = blocks[world.getBlock(x, y, z)];
        if (!block.solid) continue;
        for (const box of block.boxes) {
          if (x + box[0] >= p.x + HALF - EPS || x + box[3] <= p.x - HALF + EPS ||
              z + box[2] >= p.z + HALF - EPS || z + box[5] <= p.z - HALF + EPS) continue;
          p.y = Math.max(p.y, y + box[4]);
          if (p.y > HEIGHT - BODY) return false;
        }
      }
    }
  }
  return true;
}

/** Find the maximum safe displacement over the whole axis sweep, including fast falls. */
function sweep(world, p, axis, amount) {
  const x0 = p.x - HALF;
  const x1 = p.x + HALF;
  const y0 = p.y;
  const y1 = p.y + BODY;
  const z0 = p.z - HALF;
  const z1 = p.z + HALF;
  const dx = axis === 0 ? amount : 0;
  const dy = axis === 1 ? amount : 0;
  const dz = axis === 2 ? amount : 0;
  const left = Math.floor(x0 + Math.min(0, dx) + EPS);
  const right = Math.floor(x1 + Math.max(0, dx) - EPS);
  const bottom = Math.floor(y0 + Math.min(0, dy) + EPS);
  const top = Math.floor(y1 + Math.max(0, dy) - EPS);
  const back = Math.floor(z0 + Math.min(0, dz) + EPS);
  const front = Math.floor(z1 + Math.max(0, dz) - EPS);
  const low = axis === 0 ? x0 : axis === 1 ? y0 : z0;
  const high = axis === 0 ? x1 : axis === 1 ? y1 : z1;
  const min = axis === 1 ? 0 : -BORDER;
  const max = axis === 1 ? HEIGHT : BORDER;
  let allowed = Math.max(min - low, Math.min(amount, max - high));
  for (let y = bottom; y <= top; y++) {
    for (let z = back; z <= front; z++) {
      for (let x = left; x <= right; x++) {
        const block = blocks[world.getBlock(x, y, z)];
        if (!block.solid) continue;
        for (const box of block.boxes) {
          if (axis !== 0 && (x + box[0] >= x1 - EPS || x + box[3] <= x0 + EPS)) continue;
          if (axis !== 1 && (y + box[1] >= y1 - EPS || y + box[4] <= y0 + EPS)) continue;
          if (axis !== 2 && (z + box[2] >= z1 - EPS || z + box[5] <= z0 + EPS)) continue;
          const base = axis === 0 ? x : axis === 1 ? y : z;
          if (amount > 0) {
            const gap = base + box[axis] - high;
            if (gap >= -EPS) allowed = Math.min(allowed, Math.max(0, gap));
          } else {
            const gap = base + box[axis + 3] - low;
            if (gap <= EPS) allowed = Math.max(allowed, Math.min(0, gap));
          }
        }
      }
    }
  }
  return allowed;
}

/** Retry a blocked step with head clearance, then drop to the actual tread height. */
function horizontal(world, p, axis, amount, careful) {
  if (!amount) return;
  const key = axis === 0 ? "x" : "z";
  const start = p[key];
  const floor = p.y;
  let allowed = sweep(world, p, axis, amount);
  if (p.grounded && !p.flying && Math.abs(allowed - amount) > EPS) {
    p.y += sweep(world, p, 1, STEP);
    const raised = sweep(world, p, axis, amount);
    if (Math.abs(raised) > Math.abs(allowed) + EPS) allowed = raised;
    else p.y = floor;
  }
  p[key] += allowed;
  if (p.y > floor) p.y += sweep(world, p, 1, floor - p.y - EPS);
  if (careful && sweep(world, p, 1, -STEP) <= -STEP) {
    p[key] = start;
    p.y = floor;
  }
}

/** Walk, jump, sneak or fly for one tick. The heading is in radians about +Y. */
export function tick(world, p, input) {
  const sneak = input.sneak && !p.flying;
  const speed = p.flying ? (input.run ? 21.6 : 10.92) : sneak ? 1.31 : input.run ? 5.612 : 4.317;
  const forward = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
  const side = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (side || forward) {
    const x = p.x;
    const z = p.z;
    const length = speed * DT * (side && forward ? Math.SQRT1_2 : 1);
    const a = Math.sin(p.yaw) * length;
    const b = Math.cos(p.yaw) * length;
    horizontal(world, p, 0, side * b - forward * a, sneak && p.grounded);
    horizontal(world, p, 2, -forward * b - side * a, sneak && p.grounded);
    if (p.grounded) p.stride += Math.sqrt((x - p.x) ** 2 + (z - p.z) ** 2);
  }

  if (p.flying) {
    p.vy = ((input.jump ? 1 : 0) - (input.sneak ? 1 : 0)) * speed;
    p.coyote = 0;
  } else if (input.jump && (p.grounded || p.coyote > 0)) {
    p.vy = JUMP;
    p.coyote = 0;
  } else {
    p.vy = (p.vy + FALL) * DRAG - FALL;
    if (p.coyote > 0) p.coyote--;
  }
  const distance = p.vy * DT;
  const allowed = sweep(world, p, 1, distance);
  p.y += allowed;
  const contact = Math.abs(allowed - distance) > EPS;
  const grounded = contact && distance < 0 && !p.flying;
  if (p.grounded && !grounded && distance < 0 && !p.flying) p.coyote = 3;
  p.grounded = grounded;
  if (contact) p.vy = 0;
}
