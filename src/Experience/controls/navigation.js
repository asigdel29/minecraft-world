// Shared destinations for the home path, deep links, chat and the guided tour.
import { GROUND, BORDER, HEIGHT } from "../../voxel/chunk.js";
import { EYE, BODY, HALF } from "../../voxel/physics.js";
import { PARK_SPAWN } from "../park/attractions.js";

export const start = { x: PARK_SPAWN[0] + 0.5, y: GROUND, z: PARK_SPAWN[1] + 0.5, yaw: 0.75, pitch: 0.15 };
export const commands = { destination: null, time: null, flight: false, action: null };

/** Stand on the painted side, within normal reach, and aim exactly at its centre. */
export function viewpoint({ center, nx, nz, floor, width }) {
  const [x, y, z] = center;
  const distance = width > 3 ? 4.75 : 3.8;
  return {
    x: x + nx * distance, y: floor, z: z + nz * distance,
    yaw: Math.atan2(nx, nz), pitch: Math.atan2(y - floor - EYE, distance),
  };
}

/** Keep a wide sign within the short axis of a phone, including after a rotation. */
export function viewFov(fov, aspect) {
  if (aspect >= 0.86) return fov;
  const half = Math.tan(fov * Math.PI / 360) * 0.86 / aspect;
  return Math.min(110, Math.atan(half) * 360 / Math.PI);
}

/** Commands are local control requests, never untrusted chat from the relay. */
export function command(text) {
  const [name, ...args] = text.trim().split(/\s+/);
  if (name === "/help") return "/spawn  /tp x y z  /time set day|night|0-23999  /help";
  if (name === "/spawn") {
    commands.destination = start;
    return "Back at the plaza.";
  }
  if (name === "/tp") {
    const [x, y, z] = args.map(Number);
    if (args.length !== 3 || ![x, y, z].every(Number.isFinite) || Math.abs(x) > BORDER - HALF ||
        Math.abs(z) > BORDER - HALF || y < 0 || y > HEIGHT - BODY) return "Use /tp x y z inside the park border.";
    commands.destination = { x, y, z, yaw: 0, pitch: 0 };
    return `Moved to ${x} ${y} ${z}.`;
  }
  if (name === "/time" && args[0] === "set") {
    const hour = args[1] === "day" ? 6000 : args[1] === "night" ? 18000 : Number(args[1]);
    if (args.length !== 2 || !Number.isInteger(hour) || hour < 0 || hour >= 24000) {
      return "Use /time set day, night or a number from 0 to 23999.";
    }
    commands.time = hour / 24000;
    return `Local time: ${args[1]}.`;
  }
  return "Unknown command. Type /help for the list.";
}
