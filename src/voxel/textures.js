// Original 16 px tiles. The preview icons and the GPU use the same pixels.
import { tiles } from "./blocks.js";
import { ink } from "./palette.js";

const art = {
  heart: ["01100110", "11111111", "11111111", "11111111", "01111110", "00111100", "00011000"],
  spark: ["0001000", "0001000", "0011100", "1111111", "0011100", "0001000", "0001000"],
  smile: ["00000000", "01100110", "01100110", "00000000", "10000001", "01111110", "00000000"],
  screen: ["00000000", "01000000", "00100000", "00010000", "00100000", "01001111", "00000000"],
};
const colors = {};

/** Dither plus sparse grain keeps the landscape legible at a distance. */
function pixel({ color, pattern }, x, y) {
  const hash = ((x * 1699 + y * 3137 + x * y * 1711) ^ (x << (y & 7))) & 255;
  const grain = (hash / 255 - 0.5) * 18;
  const dx = Math.abs(x - 7.5);
  const dy = Math.abs(y - 7.5);
  const edge = dx === 7.5 || dy === 7.5;
  const check = (x + y) & 1;
  let shade = grain;
  let alpha = 255;
  switch (pattern) {
    case "air":
      return [0, 0, 0, 0];
    case "matte":
      shade = (edge ? -9 : 0) + grain * 0.3 + (x === 1 || y === 1 ? 6 : 0);
      break;
    case "plaster":
      shade = grain * 0.45;
      break;
    case "turf":
      if (y > 3 + (x * 7 % 5)) color = ink.soil;
      else shade -= 12;
      break;
    case "meadow":
      shade = hash < 25 ? 19 : hash > 222 ? -19 : grain * 0.5;
      break;
    case "soil":
      shade = grain * 1.8 + (check ? 4 : -4);
      break;
    case "bark":
      shade = grain + ((x * 7 + (y >> 3)) % 5 - 2) * 8;
      break;
    case "rings":
      shade = (Math.max(dx, dy) % 3) * 15;
      break;
    case "leaf":
      shade = ((x >> 1) + (y >> 1) * 3) % 5 * 9 - 19 + grain;
      if (hash < 15) alpha = 0;
      break;
    case "brick":
    case "shingle": {
      const column = (x + ((y >> 2) & 1) * 4) % 8;
      if (y % 4 === 3 || !column) shade = pattern === "brick" ? -44 : -29;
      else shade += y % 4 === 0 ? 19 : column === 1 ? 8 : 0;
      break;
    }
    case "board":
      if (y % 4 === 3 || (x + 5 * (y >> 2)) % 16 === 0) shade = -35;
      else if (y % 4 === 0) shade += 13;
      break;
    case "paver":
      if (!x || !y) shade = -28;
      else if (x === 1 || y === 1) shade = 16;
      break;
    case "checker":
      if ((x < 8) !== (y < 8)) color = ink.night;
      break;
    case "stripe":
      if ((x & 7) < 4) color = ink.paper;
      break;
    case "chrome":
      shade = [16, 40, 55, 29, 8, -4, -26, -87, -64, -31, -8, 7, 17, 24, 6, -26][y];
      if (x === 0 || x === 15) shade = -36;
      if ([10, 11, 15].includes(x + y)) shade += 45;
      break;
    case "neon":
      shade = edge ? -87 : dx + dy > 10 ? -24 : 15 + check * 12;
      if (x === 2 || y === 2) color = ink.paper;
      break;
    case "glass":
      alpha = edge ? 205 : 88;
      if ((x + y === 10 || x + y === 13 || x + y === 14) && !edge) {
        color = ink.paper;
        alpha = 161;
      }
      break;
    case "water":
      alpha = 174;
      if ((y + (x >> 2)) % 8 === 0) shade = 27;
      break;
    case "books":
      if (y % 8 < 6) color = [ink.soda, ink.berry, ink.sun, ink.leaf, ink.rose][(x >> 1) % 5];
      if (x % 2 === 1) shade -= 18;
      if (y % 8 === 1) shade += 22;
      break;
    case "flower":
    case "sprout": {
      const leaf = y >= 7 && (dx < 1 || Math.abs(y - dx - 7) < 1.8 && dx < 5);
      if (leaf) color = "#40ae68";
      else if (pattern === "sprout" || dx + Math.abs(y - 6) > 5) alpha = 0;
      else if (dx < 2 && y >= 5 && y <= 7) color = "#ffab26";
      break;
    }
    default:
      if (art[pattern]?.[y - 4]?.[x - 4] === "1") {
        color = { smile: ink.night, heart: ink.berry, spark: ink.cream, screen: ink.mint }[pattern];
      } else if (edge) shade -= 24;
  }
  const rgb = colors[color] ??= [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return [rgb[0] + shade, rgb[1] + shade, rgb[2] + shade, alpha];
}

let pixels;

/** Rows start at the top for both canvas and our texture-array coordinates. */
export function tilePixels() {
  if (pixels) return pixels;
  pixels = new Uint8ClampedArray(tiles.length * 1024);
  tiles.forEach((tile, layer) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) pixels.set(pixel(tile, x, y), layer * 1024 + y * 64 + x * 4);
    }
  });
  return pixels;
}
