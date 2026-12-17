// A column stores eight contiguous 16-cube sections, with X as the fast axis.
export const SIZE = 16;
export const HEIGHT = 128;
export const BORDER = 512;
export const GROUND = 48;
export const SECTION = SIZE ** 3;
export const VOLUME = SIZE * SIZE * HEIGHT;

/** Keep signed column coordinates distinct, including at the negative edge. */
export const columnKey = (cx, cz) => (cx << 16) | (cz & 0xffff);
export const indexOf = (x, y, z) => (y << 8) | ((z & 15) << 4) | (x & 15);

/** The positive border is the outside face of the last block. */
export const inside = (x, y, z) =>
  x >= -BORDER && x < BORDER && z >= -BORDER && z < BORDER && y >= 0 && y < HEIGHT;

/** Views share the column buffers so thread transfers need only two buffers. */
export function column(cx, cz, blocks = new Uint8Array(VOLUME), light = new Uint8Array(VOLUME)) {
  const sections = Array.from({ length: HEIGHT / SIZE }, (_, i) => ({
    blocks: blocks.subarray(i * SECTION, (i + 1) * SECTION),
    light: light.subarray(i * SECTION, (i + 1) * SECTION),
  }));
  return { cx, cz, blocks, light, sections };
}
