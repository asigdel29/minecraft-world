// The byte id is part of the saved world format. Append new tiles; never reorder them.
import { ink, pastels } from "./palette.js";

export const OPAQUE = 0;
export const CUTOUT = 1;
export const BLEND = 2;
export const B = {};
export const blocks = [];
export const tiles = [];
export const categories = ["Garden", "Build", "Glow", "Candy"];
const cube = [[0, 0, 0, 1, 1, 1]];
const slab = [[0, 0, 0, 1, 0.5, 1]];
const treads = [
  [0, 0.5, 0, 1, 1, 0.5], [0.5, 0.5, 0, 1, 1, 1],
  [0, 0.5, 0.5, 1, 1, 1], [0, 0.5, 0, 0.5, 1, 1],
];

/** Assign the same layer to faces with identical artwork. */
function tile(color, pattern) {
  return tiles.push({ color, pattern }) - 1;
}

/** Define one block for generation, rendering, collision and relay validation. */
function block(key, name, color, pattern = "matte", category = 1, options = {}) {
  const id = blocks.length;
  const { shape = "cube", pass = OPAQUE, light = 0, top, direction = 0 } = options;
  const boxes = shape === "stairs" ? [...slab, treads[direction]] : shape === "slab" ? slab : cube;
  const side = tile(color, pattern);
  const faces = Array(6).fill(side);
  if (top) faces[3] = tile(color, top);
  if (pattern === "turf") faces[2] = blocks[B.soil].faces[0];
  const solid = options.solid ?? shape !== "cross";
  B[key] = id;
  blocks.push({
    id, name, color, faces, shape, boxes, solid, light, pass,
    transparent: pass !== OPAQUE || !solid || shape !== "cube",
    category: categories[category], hidden: id === 0 || direction !== 0,
  });
}

block("air", "Air", ink.paper, "air", 0, { solid: false });
block("soil", "Cocoa soil", ink.soil, "soil", 0);
block("rock", "Moon rock", ink.slate, "soil", 0);
block("turf", "Lilac turf", ink.lilac, "turf", 0, { top: "meadow" });
block("grass", "Mint lawn", ink.leaf, "turf", 0, { top: "meadow" });
block("sand", "Sugar sand", ink.cream, "soil", 0);
block("water", "Soda water", ink.pool, "water", 0, { pass: BLEND, solid: false });
block("wood", "Mulberry trunk", ink.bark, "bark", 0, { top: "rings" });
block("leaf", "Tea leaves", "#42bf96", "leaf", 0, { pass: CUTOUT });
block("bloom", "Cherry cloud", ink.gum, "leaf", 0, { pass: CUTOUT });
block("lilac", "Lilac cloud", ink.plum, "leaf", 0, { pass: CUTOUT });
block("lime", "Lemon leaves", "#a9de53", "leaf", 0, { pass: CUTOUT });
block("petal", "Peach blossom", ink.rose, "leaf", 0, { pass: CUTOUT });
const plant = { shape: "cross", pass: CUTOUT };
block("daisy", "Butter daisy", ink.paper, "flower", 0, plant);
block("poppy", "Jam poppy", "#ff437a", "flower", 0, plant);
block("sprout", "Little sprout", ink.leaf, "sprout", 0, plant);
block("star", "Star flower", ink.sun, "flower", 0, plant);
block("brick", "Bubblegum brick", ink.gum, "brick");
block("jam", "Jam brick", "#d3516a", "brick");
block("cream", "Vanilla stucco", ink.cream, "plaster");
block("dark", "Inkwell", ink.night, "matte");
block("roof", "Indigo shingles", "#5b497d", "shingle");
block("plank", "Maple board", ink.peach, "board");
block("floor", "Tea board", "#b77163", "board");
block("checker", "Checker tile", ink.paper, "checker");
block("walk", "Sorbet stone", "#ffc68f", "paver");
block("step", "Sugar slab", ink.cream, "plaster", 1, { shape: "slab" });
for (let i = 0; i < 4; i++) {
  block(["stairs", "east", "south", "west"][i], "Maple stairs", ink.peach, "board", 1,
    { shape: "stairs", direction: i });
}
block("books", "Paperback stack", ink.bark, "books");
block("glass", "Jelly glass", ink.soda, "glass", 1, { pass: BLEND });
block("roseGlass", "Pink lens", ink.rose, "glass", 1, { pass: BLEND });
block("stripe", "Striped canvas", ink.berry, "stripe");
block("tile", "Pool tile", ink.mint, "paver");
block("steel", "Chrome block", ink.chrome, "chrome", 2);
block("lamp", "Neon lamp", "#ffe780", "neon", 2, { light: 15 });
block("pink", "Pop light", "#ff739f", "neon", 2, { light: 14 });
block("blue", "Ice light", "#7cf8ff", "neon", 2, { light: 14 });
block("gold", "Disco gold", ink.sun, "chrome", 2);
block("heart", "Love sticker", ink.rose, "heart", 2, { light: 6 });
block("spark", "Star sticker", ink.iris, "spark", 2, { light: 7 });
block("smile", "Sun sticker", ink.sun, "smile", 2);
block("screen", "Bit screen", ink.night, "screen", 2, { light: 8 });
block("ribbon", "Candy ribbon", ink.lilac, "stripe", 2);
block("cloud", "Cloud cushion", ink.paper, "plaster", 2);
for (const [name, color] of pastels) block(name.toLowerCase(), `${name} cube`, color, "matte", 3);

export const inventory = blocks.filter((b) => !b.hidden);
export const occludes = Uint8Array.from(blocks, (b) => !b.transparent);
export const emission = Uint8Array.from(blocks, (b) => b.light);
export const initialBar = [B.brick, B.turf, B.plank, B.glass, B.leaf, B.stairs, B.lamp, B.steel, B.heart];

/** Four stair rotations occupy successive ids, but use a single inventory slot. */
export function itemId(id) {
  return blocks[id]?.shape === "stairs" ? B.stairs : id;
}
