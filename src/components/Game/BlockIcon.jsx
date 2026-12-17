// Isometric inventory art uses the tile pixels without an additional WebGL context.
import { useLayoutEffect, useRef } from "react";
import { blocks } from "../../voxel/blocks.js";
import { tilePixels } from "../../voxel/textures.js";

const icons = new Map();

/** Draw each item once, mapping the three faces into a tiny isometric projection. */
function drawIcon(id) {
  if (icons.has(id)) return icons.get(id);
  const image = document.createElement("canvas");
  const tile = document.createElement("canvas");
  image.width = image.height = 64;
  tile.width = tile.height = 16;
  const ctx = image.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const block = blocks[id];
  const face = (i, transform, shade) => {
    const offset = block.faces[i] * 1024;
    tile.getContext("2d").putImageData(new ImageData(tilePixels().slice(offset, offset + 1024), 16), 0, 0);
    ctx.setTransform(...transform);
    ctx.drawImage(tile, 0, 0);
    if (shade) {
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = `rgba(43,20,68,${shade})`;
      ctx.fillRect(0, 0, 16, 16);
      ctx.globalCompositeOperation = "source-over";
    }
  };
  if (block.shape === "cross") face(0, [4, 0, 0, 4, 0, 0]);
  else {
    const h = block.shape === "slab" || block.shape === "stairs" ? 1 : 2;
    const top = 48 - 16 * h;
    face(0, [2, 1, 0, h, 0, top], 0.15);
    face(5, [2, -1, 0, h, 32, top + 16], 0.32);
    face(3, [2, 1, -2, 1, 32, top - 16], 0);
    if (block.shape === "stairs") {
      face(0, [2, 1, 0, 1, 16, 8], 0.15);
      face(5, [1, -0.5, 0, 1, 48, 24], 0.32);
      face(3, [2, 1, -1, 0.5, 32, 0], 0);
    }
  }
  icons.set(id, image);
  return image;
}

/** Draw lazily so opening the inventory does not hold up the first frame. */
export default function BlockIcon({ id }) {
  const canvas = useRef();
  useLayoutEffect(() => {
    const ctx = canvas.current.getContext("2d");
    ctx.clearRect(0, 0, 64, 64);
    ctx.drawImage(drawIcon(id), 0, 0);
  }, [id]);
  return <canvas ref={canvas} width="64" height="64" className="block-icon" aria-hidden="true" />;
}
