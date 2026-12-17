// Footfalls follow distance travelled rather than the keyboard repeat rate.
import { playSound } from "./audioSystem.js";

/** Stay quiet while airborne or pushing into an obstacle. */
export function footstep(game) {
  const p = game.player;
  if (!p.grounded || p.stride - game.lastStep < 1.85) return;
  game.lastStep = p.stride;
  playSound("step", game.world.getBlock(Math.floor(p.x), Math.floor(p.y - 0.01), Math.floor(p.z)));
}
