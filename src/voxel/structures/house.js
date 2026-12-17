// A three-storey gallery with a real stairwell, deep eaves and wall-mounted prints.
import { PANELS } from "../../data/floors.js";
import { B } from "../blocks.js";

const walls = {
  "lobby-left": [-6, 0], "lobby-right": [4, 0],
  "studio-1": [-8, 6], "studio-2": [-3, 6], "studio-3": [2, 6], "studio-4": [7, 6],
  "loft-left": [-7, 12], "loft-right": [5, 12],
};

/** Recess the glass between cream sills, timber mullions and flower boxes. */
function windows({ fill, put }, y) {
  for (const x of [-7, -3, 3, 7]) {
    fill(x - 1, y + 1, 8, x + 1, y + 3, 8, B.glass);
    fill(x, y + 1, 8, x, y + 3, 8, B.wood);
    fill(x - 1, y + 4, 9, x + 1, y + 4, 9, B.cream);
    fill(x - 1, y, 9, x + 1, y, 9, B.floor);
    fill(x - 1, y + 1, 9, x + 1, y + 1, 9, B.leaf);
    put(x, y + 2, 9, y === 6 ? B.star : B.daisy);
  }
  for (const side of [-10, 10]) {
    for (const z of [-5, 0, 5]) {
      fill(side, y + 1, z - 1, side, y + 3, z + 1, B.glass);
      fill(side, y + 1, z, side, y + 3, z, B.wood);
      fill(side, y, z - 1, side, y, z + 1, B.cream);
    }
  }
}

/** The central heart is part of the roof, not a floating decal. */
function crown({ fill, put, roof }) {
  roof(12, 17, 10, 5, B.roof);
  fill(-8, 22, -6, 8, 22, 6, B.jam);
  fill(-7, 23, -5, 7, 23, 5, B.roof);
  fill(5, 21, -2, 6, 25, -1, B.brick);
  fill(4, 26, -3, 7, 26, 0, B.cream);
  for (let i = 0; i < 5; i++) {
    const r = 5 - i;
    fill(-r, 16 + i, 10 - i, r, 16 + i, 10, B.cream);
    for (const x of [-r, r]) fill(x, 17 + i, 9 - i, x, 17 + i, 11, B.dark);
  }
  put(0, 22, 11, B.gold);
  put(0, 21, 11, B.dark);
  for (const x of [-2, -1, 1, 2]) put(x, 19, 11, B.pink);
  fill(-2, 18, 11, 2, 18, 11, B.pink);
  fill(-1, 17, 11, 1, 17, 11, B.pink);
  put(0, 16, 11, B.pink);
}

/** Build around a six-block storey height and keep the approach to every print clear. */
export function house(plan) {
  const home = plan.at(-14, -3);
  const { fill, room, stairs, put, sign } = home;
  for (const y of [0, 6, 12]) {
    fill(-11, y - 1, -9, 11, y - 1, 9, B.wood);
    fill(-10, y - 1, -8, 10, y - 1, 8, B.plank);
    room(10, y, 8, 5, y === 6 ? B.brick : B.jam);
    if (y) fill(-9, y - 1, 1, -8, y - 1, 6, B.air);
    for (const x of [-10, -5, 5, 10]) {
      fill(x, y, 8, x, y + 4, 8, B.cream);
      put(x, y + 4, 9, B.gold);
      put(x, y + 3, 9, B.lamp);
      put(x, y + 4, -7, B.lamp);
    }
    windows(home, y);
    fill(-1, y, 8, 1, y + 3, 8, y ? B.glass : B.air);
    if (y) {
      fill(-2, y - 1, 9, 2, y - 1, 10, B.cream);
      fill(-2, y, 10, 2, y, 10, B.wood);
      put(0, y, 10, B.spark);
    }
    for (const x of [-4, 4]) {
      for (const z of [-3, 4]) put(x, y + 4, z, B.lamp);
    }
    fill(-2, y - 1, -4, 2, y - 1, 7, B.checker);
  }
  for (const y of [0, 6]) stairs(-9, y, 6, 2, 6);
  for (const x of [-2, 2]) {
    fill(x, 0, 10, x, 3, 10, B.wood);
    put(x, 3, 11, B.lamp);
  }
  for (let x = -3; x <= 3; x++) {
    fill(x, 4, 9, x, 4, 11, x & 1 ? B.cream : B.jam);
    put(x, 3, 11, x & 1 ? B.cream : B.jam);
  }
  crown(home);
  for (const panel of PANELS) {
    const [x, floor] = walls[panel.anchor];
    sign({ ...panel, anchorId: panel.anchor }, x, floor, -8);
  }
  fill(-1, 12, -7, 1, 12, -7, B.wood);
  sign({ id: "terminal", modal: "terminal", title: "Guestbook" }, -1, 12, -7, 3, 2, B.screen);
}
