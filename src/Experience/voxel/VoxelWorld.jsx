// Bind terrain residency to the current player column and the selected view distance.
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGame } from "../stores/gameStore";
import { createStream } from "./stream";

/** Keep the title interactive as soon as the nearby park has reached the scene. */
export default function VoxelWorld({ game }) {
  const root = useRef();
  useEffect(() => {
    const stream = createStream(root.current, game, (error) => useGame.setState({ error }));
    game.stream = stream;
    return () => {
      stream.dispose();
      game.stream = null;
    };
  }, [game]);
  useFrame(() => {
    if (!game.stream) return;
    const { x, z } = game.player;
    const { progress, options, screen } = useGame.getState();
    const distance = Math.min(options.distance, game.distance);
    const title = screen === "title" || (screen === "options" && useGame.getState().returnTo === "title");
    game.stream.update(Math.floor(x / 16), Math.floor(z / 16), title ? Math.max(4, distance) : distance);
    if (progress === 100) return;
    let ready = 0;
    let total = 0;
    for (const entry of game.stream.entries.values()) {
      if (entry.priority > 10) continue;
      total++;
      if (game.world.getColumn(entry.cx, entry.cz)) ready++;
    }
    const value = Math.round(100 * ready / Math.max(1, total));
    if (value !== progress) useGame.setState({ progress: value });
  }, -1);
  return <group ref={root} />;
}
