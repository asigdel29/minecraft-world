// Render the same six-piece character for each visitor on the room timeline.
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { useFrame } from "@react-three/fiber";
import { LERP_SPEED, dampFraction, samplePose } from "./remoteInterp";
import Avatar from "./voxel/Avatar";

/** Repaint the tag only on a new name, chat message or expiry. */
function paintTag(texture, text) {
  if (texture.name === text) return;
  texture.name = text;
  const ctx = texture.image.getContext("2d");
  ctx.clearRect(0, 0, 512, 64);
  ctx.font = '800 32px "DM Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const width = Math.min(512, ctx.measureText(text).width + 36);
  ctx.fillStyle = "#261d40e6";
  ctx.fillRect(256 - width / 2, 0, width, 64);
  ctx.fillStyle = "#fffbee";
  ctx.fillText(text, 256, 32, 476);
  texture.needsUpdate = true;
}

/** Keep pose and texture ownership across membership changes. */
export default function RemotePlayer({ peer, game }) {
  const group = useRef();
  const tag = useRef();
  const pose = useRef({ x: 0, z: 0, y: 0, pitch: 0, yaw: 0, stride: 0, motion: 0 });
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 64;
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);

  useFrame(({ camera }, delta) => {
    const p = pose.current;
    const { x, z } = p;
    group.current.visible = false;
    if (!game.network || !samplePose(peer.samples, game.network.serverTime(), p)) return;
    const distance = (camera.position.x - p.x) ** 2 + (camera.position.z - p.z) ** 2 +
      (camera.position.y - p.y - 1.5) ** 2;
    if (distance < 0.45 || distance > Math.min(80, game.distance * 13) ** 2) return;
    group.current.visible = true;
    p.motion += ((p.walking ? 1 : 0) - p.motion) * dampFraction(LERP_SPEED, delta);
    p.stride += Math.min(1, Math.hypot(x - p.x, z - p.z));
    tag.current.position.set(p.x, p.y + 2.14, p.z);
    const text = peer.bubble?.until > Date.now() ? peer.bubble.text : peer.character.username;
    paintTag(texture, text.length > 30 ? `${text.slice(0, 27)}...` : text);
  }, -0.5);

  return (
    <group ref={group} visible={false}>
      <Avatar pose={pose} character={peer.character} />
      <sprite ref={tag} scale={[2.8, 0.35, 1]}>
        <spriteMaterial map={texture} transparent depthWrite={false} />
      </sprite>
    </group>
  );
}
