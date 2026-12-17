// Draw remote players on a fixed-delay timeline instead of chasing the last packet.
export const BUFFER_MS = 100;
const MAX_AHEAD_MS = 100;

// Only the strength of the limb swing uses damping, never the player position.
export const LERP_SPEED = 8;

/**
 * Frame-rate-independent damping fraction for exponential smoothing: the share
 * of the remaining gap to close this frame given `speed` and `step` seconds.
 * Used for position lerps so they converge at the same rate regardless of FPS.
 */
export const dampFraction = (speed, step) => 1 - Math.exp(-speed * step);

/**
 * Step `current` toward `target` along the shortest angular path by fraction `t`
 * (capped at 1, so a large t snaps rather than overshoots). Wraps correctly
 * across the +/-PI seam.
 */
export const stepAngle = (current, target, t) => {
  let diff = target - current;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  return current + diff * Math.min(1, t);
};

/** Retain recent samples, merging duplicates and cutting the path at teleports. */
export function addSnapshot(peer, next) {
  const { samples } = peer;
  const last = samples[samples.length - 1];
  if (last) {
    if (next.time < last.time) return;
    if (next.time - last.time > 500 ||
        (next.x - last.x) ** 2 + (next.y - last.y) ** 2 + (next.z - last.z) ** 2 > 25) {
      samples.length = 0;
    } else if (next.time === last.time) samples.pop();
  }
  samples.push(next);
  if (samples.length > 16) samples.shift();
  peer.position = next;
}

/** Interpolate between server timestamps. Coast for at most 100 ms, then hold still. */
export function samplePose(samples, serverNow, out) {
  if (!samples.length) return false;
  const time = serverNow - BUFFER_MS;
  let i = samples.length - 1;
  while (i > 0 && samples[i - 1].time > time) i--;
  const end = samples[i];
  const start = samples[Math.max(i - 1, 0)];
  const span = end.time - start.time;
  const extra = Math.max(0, time - end.time);
  const t = span ? Math.min(time - start.time, span + Math.min(MAX_AHEAD_MS, span * 2)) / span : 1;
  out.x = start.x + (end.x - start.x) * t;
  out.y = start.y + (end.y - start.y) * t;
  out.z = start.z + (end.z - start.z) * t;
  out.yaw = stepAngle(start.yaw, end.yaw, t);
  out.pitch = start.pitch + (end.pitch - start.pitch) * Math.min(1, t);
  out.flying = end.flying;
  out.walking = end.walking && extra <= MAX_AHEAD_MS;
  return true;
}

/** Choose the least delayed ping from a rolling window to avoid clock jitter. */
export function roomClock() {
  const recent = [];
  return {
    offset: 0,
    ping: null,
    /** A high-RTT reply must not skew the next render timestamp. */
    observe(sent, time, received) {
      if (received < sent) return;
      recent.push({ ping: received - sent, offset: time - (sent + received) / 2 });
      if (recent.length > 12) recent.shift();
      const best = recent.reduce((a, b) => a.ping < b.ping ? a : b);
      this.offset = best.offset;
      this.ping = best.ping;
    },
  };
}
