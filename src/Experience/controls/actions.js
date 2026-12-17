// Translate a hit into one creative action before the scene is drawn.
import { B, blocks } from "../../voxel/blocks.js";
import { inside } from "../../voxel/chunk.js";
import { overlapsPlayer } from "../../voxel/physics.js";
import { isProtected, paintingAt } from "../../voxel/protectedCells.js";
import { learned, notify, selectSlot, useGame } from "../stores/gameStore.js";
import { openPrint } from "../../components/Game/content.jsx";
import { playSound } from "../../utils/audioSystem.js";

/** A new solid cell needs space for the local player and every connected peer. */
export function canPlace(world, x, y, z, player, others) {
  if (!inside(x, y, z) || !world.getColumn(x >> 4, z >> 4) || isProtected(x, y, z)) return false;
  if (world.getBlock(x, y, z) || overlapsPlayer(x, y, z, player)) return false;
  if (others) {
    for (const peer of others) {
      if (peer.position && overlapsPlayer(x, y, z, peer.position)) return false;
    }
  }
  return true;
}

/** Start the hand and particle clocks on the same frame as the visible change. */
export function act(game, hit, action, now) {
  if (!hit) return;
  const { slot, bar } = useGame.getState();
  const panel = paintingAt(hit);
  if (action === "place" && panel) {
    openPrint(panel);
    return;
  }
  if (action === "pick") {
    selectSlot(slot, hit.id);
    return;
  }
  if (action === "break") {
    if (isProtected(hit.x, hit.y, hit.z)) {
      notify("This sign stays here.");
      return;
    }
    game.network.edit(hit.x, hit.y, hit.z, B.air);
    game.burst = { ...hit, now };
    playSound("break", hit.id);
  } else {
    const x = hit.x + hit.nx;
    const y = hit.y + hit.ny;
    const z = hit.z + hit.nz;
    if (!canPlace(game.world, x, y, z, game.player, game.network?.peers.values())) return;
    const direction = (Math.round(-game.player.yaw / (Math.PI / 2)) + 4) & 3;
    const block = blocks[bar[slot]].shape === "stairs" ? B.stairs + direction : bar[slot];
    game.network.edit(x, y, z, block);
    playSound("place", block);
  }
  game.swing = now;
  learned(2);
}
