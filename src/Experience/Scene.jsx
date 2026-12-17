// A single mutable simulation is shared by the camera, terrain and presence boundaries.
import { useState } from "react";
import { Vector3 } from "three";
import { createWorld } from "../voxel/world.js";
import { playerAt } from "../voxel/physics.js";
import { start } from "./controls/navigation.js";
import { useMultiplayer } from "./stores/useMultiplayer.jsx";
import Player from "./Player";
import RemotePlayers from "./RemotePlayers";
import VoxelWorld from "./voxel/VoxelWorld";
import Sky from "./voxel/Sky";
import Paintings from "./voxel/Paintings";

/** Keep the hot paths local to this canvas so remounts also reset the simulation. */
export default function Scene() {
  const [game] = useState(() => ({
    player: playerAt(start.x, start.y, start.z, start.yaw, start.pitch),
    world: createWorld(), edits: new Map(), stream: null, network: null,
    day: 1, time: 0.18, horizon: new Vector3(), queued: 0, distance: Infinity,
    repeatAt: 0, swing: -1, lastStep: 0, checkSpawn: true,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  }));
  useMultiplayer(game);
  return (
    <>
      <Sky game={game} />
      <VoxelWorld game={game} />
      <Paintings game={game} />
      <Player game={game} />
      <RemotePlayers game={game} />
    </>
  );
}
