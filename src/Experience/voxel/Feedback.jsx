// The outline, hand and chips share the frame clock of the block action.
import { useEffect, useMemo, useRef } from "react";
import { BoxGeometry, EdgesGeometry, Object3D } from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { blocks } from "../../voxel/blocks.js";
import { useGame } from "../stores/gameStore.js";

const count = 14;

/** The player sees contact immediately. Reuse the same chip instances on each impact. */
export default function Feedback({ game, character }) {
  const outline = useRef();
  const chips = useRef();
  const hand = useRef();
  const camera = useThree((state) => state.camera);
  const dummy = useMemo(() => new Object3D(), []);
  const edges = useMemo(() => {
    const box = new BoxGeometry(1, 1, 1);
    const geometry = new EdgesGeometry(box);
    box.dispose();
    return geometry;
  }, []);
  useEffect(() => () => edges.dispose(), [edges]);
  useFrame(({ clock }) => {
    const now = clock.elapsedTime;
    const { hit, burst } = game;
    const ui = useGame.getState();
    const active = ui.screen === "play" && ui.hud;
    outline.current.visible = active && !!hit && !ui.target;
    if (hit) {
      const half = blocks[hit.id].shape === "slab";
      outline.current.position.set(hit.x + 0.5, hit.y + (half ? 0.25 : 0.5), hit.z + 0.5);
      outline.current.scale.set(1.005, half ? 0.505 : 1.005, 1.005);
    }
    hand.current.visible = active && ui.view === 0;
    const t = Math.max(0, now - game.swing);
    const swing = !game.reducedMotion && t < 0.21 ? Math.sin((t / 0.21) * Math.PI) : 0;
    const scale = Math.tan(camera.fov * Math.PI / 360);
    hand.current.position.set(scale * camera.aspect * (0.42 - 0.09 * swing), scale * (-0.51 + 0.08 * swing), -0.67);
    hand.current.rotation.set(0.22 - swing * 0.65, 0.32, -0.14);
    hand.current.scale.setScalar(scale * Math.min(0.82, camera.aspect));
    const age = now - burst?.now;
    chips.current.visible = age < 0.37 && !game.reducedMotion;
    if (!chips.current.visible) return;
    chips.current.material.color.set(blocks[burst.id].color);
    for (let i = 0; i < count; i++) {
      const r = 0.18 + age * (1.5 + i % 4 * 0.4);
      dummy.position.set(burst.x + 0.5 + Math.sin(i * 7) * r,
        burst.y + 0.5 + age * (1.5 + i % 6) - age * age * 16, burst.z + 0.5 + Math.cos(i * 7) * r);
      dummy.rotation.set(i + age * 11, age * 7, 0);
      dummy.scale.setScalar(0.1 * (1 - age / 0.37));
      dummy.updateMatrix();
      chips.current.setMatrixAt(i, dummy.matrix);
    }
    chips.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <lineSegments ref={outline} geometry={edges}>
        <lineBasicMaterial color="#281e39" />
      </lineSegments>
      <instancedMesh ref={chips} args={[null, null, count]} frustumCulled={false}>
        <boxGeometry />
        <meshBasicMaterial />
      </instancedMesh>
      <primitive object={camera}>
        <group ref={hand}>
          {[[-0.22, 0.26, character.headColor], [0, 0.18, character.bodyColor], [0.11, 0.04, "#fff1ce"],
            [0.28, 0.3, character.bodyColor]].map(([z, length, color], i) => (
            <mesh key={z} position={[0, 0, z]} renderOrder={1000 + i}>
              <boxGeometry args={[0.28, 0.28, length]} />
              <meshLambertMaterial color={color} depthTest={false} depthWrite={false} />
            </mesh>
          ))}
        </group>
      </primitive>
      <ambientLight intensity={1.9} />
      <directionalLight position={[5, 8, 3]} intensity={2} />
    </>
  );
}
