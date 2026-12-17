// A six-piece courier with a striped jumper, pixel eyes and contrast soles.
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, NearestFilter, SRGBColorSpace } from "three";
import { useFrame } from "@react-three/fiber";

/** Paint one wraparound skin for a body part. No external model or skin service. */
function skin(color, part) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 16;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 16, 16);
  if (part === "face") {
    ctx.fillStyle = "#34213e";
    ctx.fillRect(0, 0, 16, 4);
    ctx.fillRect(0, 4, 3, 2);
    ctx.fillRect(3, 7, 2, 3);
    ctx.fillRect(11, 7, 2, 3);
    ctx.fillRect(6, 12, 4, 1);
    ctx.fillStyle = "#ff7894";
    ctx.fillRect(1, 10, 3, 1);
    ctx.fillRect(12, 10, 3, 1);
  } else {
    ctx.fillStyle = part === "boots" ? "#34213e" : "#fff4cd";
    ctx.fillRect(0, part === "boots" ? 12 : 9, 16, 3);
    ctx.fillStyle = "#fff4cd";
    ctx.fillRect(0, 15, 16, 1);
  }
  const texture = new CanvasTexture(canvas);
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Local and remote poses use the same stride clock and body dimensions. */
export default function Avatar({ pose, character, visible = true }) {
  const body = useRef();
  const head = useRef();
  const arms = useRef([]);
  const legs = useRef([]);
  const { headColor, bodyColor, legColor } = character;
  const [face, shirt, boots] = useMemo(() => [
    skin(headColor, "face"), skin(bodyColor, "shirt"), skin(legColor, "boots"),
  ], [headColor, bodyColor, legColor]);
  useEffect(() => () => {
    face.dispose();
    shirt.dispose();
    boots.dispose();
  }, [face, shirt, boots]);
  useFrame(() => {
    const p = pose.current;
    body.current.visible = !!p && visible;
    if (!p || !visible) return;
    body.current.position.set(p.x, p.y, p.z);
    body.current.rotation.y = p.yaw + Math.PI;
    head.current.rotation.x = -p.pitch * 0.75;
    const step = p.flying ? 0.25 : Math.sin(p.stride * 2.8) * 0.59 * p.motion;
    for (let i = 0; i < 2; i++) {
      legs.current[i].rotation.x = i ? step : -step;
      arms.current[i].rotation.x = i ? -step : step;
    }
  });
  return (
    <group ref={body} visible={false}>
      <mesh ref={head} position={[0, 1.55, 0]}>
        <boxGeometry args={[0.51, 0.51, 0.51]} />
        {[0, 1, 2, 3, 4, 5].map((side) => (
          <meshBasicMaterial key={side} attach={`material-${side}`} map={side === 4 ? face : null}
            color={side === 4 ? "white" : side === 3 ? headColor : "#422b4f"} />
        ))}
      </mesh>
      <mesh position={[0, 0.99, 0]}>
        <boxGeometry args={[0.48, 0.64, 0.32]} />
        <meshBasicMaterial map={shirt} />
      </mesh>
      {[-1, 1].map((sign, i) => (
        <group key={sign}>
          <group position={[sign * 0.347, 1.28, 0]} ref={(node) => { arms.current[i] = node; }}>
            <mesh position={[0, -0.3, 0]}>
              <boxGeometry args={[0.21, 0.64, 0.27]} />
              <meshBasicMaterial map={shirt} />
            </mesh>
          </group>
          <group position={[sign * 0.124, 0.68, 0]} ref={(node) => { legs.current[i] = node; }}>
            <mesh position={[0, -0.34, 0]}>
              <boxGeometry args={[0.24, 0.68, 0.29]} />
              <meshBasicMaterial map={boots} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}
