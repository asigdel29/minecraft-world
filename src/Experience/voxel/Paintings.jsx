// Wall art uses the same anchor and outward normal as the block interaction ray.
import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, LinearFilter, SRGBColorSpace } from "three";
import { paintings } from "../../voxel/structures/park.js";
import { ink } from "../../voxel/palette.js";

/** Draw image and label together. The frame stays legible even if an image fails. */
function draw(canvas, panel, image) {
  const ctx = canvas.getContext("2d");
  const { width: w, height: h } = canvas;
  ctx.fillStyle = ink.night;
  ctx.fillRect(0, 0, w, h);
  const terminal = panel.modal === "terminal";
  const paper = terminal ? "#212d43" : panel.attraction ? ink.cream : ink.paper;
  ctx.fillStyle = paper;
  ctx.fillRect(8, 8, w - 16, h - 16);
  if (image?.naturalWidth) {
    const fit = Math.min((w - 42) / image.naturalWidth, (h - 77) / image.naturalHeight);
    const width = image.naturalWidth * fit;
    const height = image.naturalHeight * fit;
    ctx.drawImage(image, (w - width) / 2, (h - 47 - height) / 2, width, height);
  } else if (panel.attraction) {
    for (let x = 20; x < w - 30; x += 26) {
      ctx.fillStyle = x % 4 === 0 ? ink.berry : ink.night;
      ctx.fillRect(x, 19, 26, 18);
      ctx.fillRect(x, h - 37, 26, 18);
    }
  }
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillStyle = terminal ? ink.mint : ink.night;
  ctx.font = `400 ${panel.attraction ? 65 : image?.naturalWidth ? 26 : 48}px "Titan One", sans-serif`;
  ctx.fillText(terminal ? "> Guestbook_" : panel.title, w / 2, image?.naturalWidth ? h - 35 : h / 2, w - 50);
}

/** The tiny face offset prevents depth fighting without detaching the artwork. */
function Print({ panel }) {
  const material = useRef();
  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = panel.width * 144;
    canvas.height = panel.height * 144;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.magFilter = LinearFilter;
    texture.anisotropy = 4;
    const image = new Image();
    let alive = true;
    const update = () => {
      if (!alive) return;
      draw(canvas, panel, image);
      texture.needsUpdate = true;
    };
    update();
    if (panel.img) {
      image.onload = update;
      image.src = panel.img;
    }
    document.fonts?.ready.then(update);
    material.current.map = texture;
    material.current.needsUpdate = true;
    return () => {
      alive = false;
      image.onload = null;
      texture.dispose();
    };
  }, [panel]);
  const [x, y, z] = panel.center;
  return (
    <mesh position={[x + panel.nx * 0.012, y, z + panel.nz * 0.012]}
      rotation={[0, Math.atan2(panel.nx, panel.nz), 0]}>
      <planeGeometry args={[panel.width - 0.03, panel.height - 0.03]} />
      <meshBasicMaterial ref={material} toneMapped={false} />
    </mesh>
  );
}

/** Never show a sign before its wall arrives or after its column leaves. */
export default function Paintings({ game }) {
  const group = useRef();
  useFrame(({ camera }) => {
    const distance = game.stream ? Math.min(60, Math.max(24, game.distance * 12)) : 0;
    for (let i = 0; i < paintings.length; i++) {
      const { anchor: [x, , z], width, nz, nx } = paintings[i];
      const mesh = group.current.children[i];
      mesh.visible = camera.position.distanceToSquared(mesh.position) < distance * distance &&
        !!game.world.getColumn(x >> 4, z >> 4) &&
        !!game.world.getColumn((x + nz * (width - 1)) >> 4, (z - nx * (width - 1)) >> 4);
    }
  });
  return <group ref={group}>{paintings.map((panel) => <Print key={panel.id} panel={panel} />)}</group>;
}
