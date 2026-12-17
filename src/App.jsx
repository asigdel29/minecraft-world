// Terrain preview. Drag to look and use WASD with R/F to fly over the plateau.
import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { FlyControls } from "three/examples/jsm/controls/FlyControls.js";
import { createWorld } from "./voxel/world.js";
import { createStream } from "./Experience/voxel/stream.js";
import Sky from "./Experience/voxel/Sky";
import "./styles/tokens.scss";

function Terrain({ onError }) {
  const { camera, gl } = useThree();
  const root = useRef();
  const [game] = useState(() => ({
    world: createWorld(), edits: new Map(), day: 1, time: 0.18, horizon: new Vector3(),
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  }));
  useEffect(() => {
    camera.lookAt(0, 48, 0);
    const controls = new FlyControls(camera, gl.domElement);
    controls.movementSpeed = 24;
    controls.dragToLook = true;
    const stream = createStream(root.current, game, onError);
    Object.assign(game, { controls, stream });
    return () => {
      controls.dispose();
      stream.dispose();
    };
  }, [camera, gl, game, onError]);
  useFrame((_, dt) => {
    game.controls?.update(Math.min(dt, 0.1));
    const pos = camera.position;
    pos.clampScalar(-511, 511);
    pos.y = Math.max(1, Math.min(127, pos.y));
    game.stream?.update(Math.floor(pos.x / 16), Math.floor(pos.z / 16), 8);
  }, -1);
  return <><Sky game={game} /><group ref={root} /></>;
}

export default function App() {
  const [error, setError] = useState("");
  if (error) return <p role="alert">{error}</p>;
  return (
    <Canvas flat style={{ height: "100dvh" }} dpr={[1, 1.5]}
      camera={{ fov: 70, position: [0, 70, 52], near: 0.035, far: 260 }}
      gl={{ antialias: false, desynchronized: true, preserveDrawingBuffer: true }}>
      <Terrain onError={setError} />
    </Canvas>
  );
}
