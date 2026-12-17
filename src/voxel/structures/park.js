// Each ride is a distinct silhouette at the position owned by the route manifest.
import { ATTRACTIONS } from "../../Experience/park/attractions.js";
import { B } from "../blocks.js";
import { columnKey } from "../chunk.js";
import { blueprint } from "./builder.js";
import { house } from "./house.js";

const rides = {
  /** A stepped arcade cabinet with a marquee and two controls. */
  "agent-arcade"({ fill, put }) {
    fill(-4, 0, -3, 4, 9, 2, B.fig);
    fill(-4, 0, 3, 4, 3, 3, B.bluebell);
    fill(-3, 4, 3, 3, 7, 3, B.screen);
    for (const x of [-4, 4]) fill(x, 0, 3, x, 9, 3, B.pink);
    for (const x of [-2, 2]) put(x, 4, 4, B.gold);
    fill(-4, 8, 3, 4, 9, 4, B.blue);
    put(0, 10, 1, B.spark);
  },

  /** Twin stacks above a sawtooth mill. */
  factory({ fill, put }) {
    fill(-5, 0, -4, 5, 5, 3, B.jam);
    for (const x of [-3, 2]) {
      for (let i = 0; i < 4; i++) fill(x + i - 1, 6, -3, x + i - 1, 6 + i, 3, B.roof);
      for (let y = 6; y < 16; y++) fill(x, y, -3, x + 1, y, -2, y % 4 < 2 ? B.cream : B.brick);
      fill(x - 1, 16, -4, x + 2, 16, -1, B.steel);
      put(x, 5, 4, B.lamp);
    }
    fill(-4, 4, 4, 4, 4, 4, B.glass);
  },

  /** A stone arch with violet lights and rows of small markers. */
  "idea-graveyard"({ fill, put }) {
    fill(-3, 0, 3, 3, 3, 3, B.rock);
    for (const x of [-4, 4]) {
      fill(x, 0, 2, x, 6, 3, B.dark);
      put(x, 7, 3, B.spark);
    }
    fill(-3, 6, 2, 3, 6, 3, B.rock);
    fill(-2, 7, 2, 2, 7, 3, B.rock);
    for (const z of [-4, -1]) {
      for (const x of [-3, 0, 3]) {
        fill(x, 0, z, x, 1, z, B.rock);
        put(x, 2, z, B.step);
        put(x, 0, z + 1, B.daisy);
      }
    }
  },

  /** An open carousel with a striped canopy and a core of books. */
  library({ fill, put }) {
    fill(-2, 0, -2, 2, 5, 3, B.books);
    for (const x of [-5, 5]) {
      for (const z of [-4, 0, 4]) {
        fill(x, 0, z, x, 5, z, B.gold);
        put(x, 4, z, B.lamp);
      }
    }
    for (let i = 0; i < 6; i++) {
      const r = 6 - i;
      for (let x = -r; x <= r; x++) fill(x, 6 + i, -r, x, 6 + i, r, (x + i) & 1 ? B.cream : B.brick);
    }
    fill(0, 12, 0, 0, 14, 0, B.gold);
    fill(1, 13, 0, 3, 14, 0, B.pink);
  },

  /** A mint and white tent over a metal bench. */
  hardware({ fill, put }) {
    fill(-4, 0, -3, 4, 3, 3, B.steel);
    for (let i = -5; i <= 5; i++) {
      const y = 8 - Math.floor(Math.abs(i) * 0.7);
      for (let z = -4; z <= 4; z++) put(i, y, z, z & 1 ? B.tile : B.milk);
    }
    for (const x of [-4, 4]) {
      fill(x, 4, 3, x, 6, 3, B.wood);
      put(x, 4, 4, B.blue);
    }
  },

  /** The tallest landmark has a suspended yellow observation deck. */
  "launch-tower"({ fill, put }) {
    fill(-4, 0, -3, 4, 4, 3, B.tile);
    for (const x of [-2, 2]) {
      for (const z of [-2, 2]) fill(x, 4, z, x, 30, z, B.cream);
    }
    for (let y = 6; y < 31; y += 4) fill(-2, y, -2, 2, y, 2, B.jam);
    fill(-4, 20, -4, 4, 21, 4, B.gold);
    fill(-4, 22, -4, 4, 23, 4, B.glass);
    fill(-4, 24, -4, 4, 24, 4, B.jam);
    fill(0, 30, 0, 0, 34, 0, B.steel);
    put(0, 35, 0, B.lamp);
  },

  /** A tiny fortune teller with a luminous crystal roof. */
  fortune({ put, fill, roof }) {
    fill(-3, 0, -3, 3, 4, 3, B.wisteria);
    for (const x of [-3, 3]) {
      fill(x, 0, 3, x, 4, 3, B.gold);
      put(x, 3, 4, B.pink);
    }
    roof(4, 5, 4, 4, B.roof);
    fill(-1, 9, -1, 1, 9, 1, B.gold);
    fill(-1, 10, -1, 1, 12, 1, B.roseGlass);
    put(0, 11, 0, B.pink);
    put(0, 13, 0, B.spark);
  },
};

const facades = {
  "agent-arcade": [1, 0], hardware: [1, 0], factory: [-1, 0],
  "launch-tower": [-1, 0], library: [0, -1],
};

/** Connect the plaza to each entrance without leaving plants in the pavement. */
function path({ fill }, x, z, tx, tz) {
  const length = Math.max(Math.abs(tx - x), Math.abs(tz - z));
  for (let i = 0; i <= length; i++) {
    const a = Math.round(x + (tx - x) * i / length);
    const b = Math.round(z + (tz - z) * i / length);
    fill(a - 1, -1, b - 1, a + 1, -1, b + 1, B.walk);
    fill(a - 1, 0, b - 1, a + 1, 0, b + 1, B.air);
  }
}

/** Layer asymmetrical clusters to give each cherry tree a broad crown. */
function tree({ fill, put }, x, z, height, leaves) {
  fill(x, 0, z, x, height, z, B.wood);
  for (const [dx, dz, dy, r] of [[-2, 0, -1, 2], [2, 1, 0, 2], [0, -2, 1, 2], [0, 0, 2, 3]]) {
    const h = height + dy;
    fill(x, h - 1, z, x + Math.max(0, dx), h - 1, z + Math.max(0, dz), B.wood);
    for (let a = -r; a <= r; a++) {
      for (let b = -r; b <= r; b++) {
        const distance = Math.abs(a) + Math.abs(b);
        if (distance > r + 1) continue;
        const top = h + (distance < r ? 2 : 1);
        const wx = x + dx + a;
        const wz = z + dz + b;
        fill(wx, h, wz, wx, top, wz, leaves);
        if (leaves === B.bloom && (a + b * 3 + dx) % 3) put(wx, top, wz, B.petal);
      }
    }
  }
}

/** Frame the gallery approach with a grove, low hedges, flower beds and lanterns. */
function garden(site) {
  const { fill, put } = site;
  for (const coords of [
    [-28, 4, 8, B.bloom], [-33, 12, 5, B.leaf], [-24, 17, 7, B.bloom],
    [3, 13, 5, B.lime], [-1, 6, 7, B.bloom], [-29, -13, 10, B.lilac],
    [-39, -23, 7, B.leaf], [-7, -23, 8, B.bloom], [7, -20, 5, B.lime],
    [16, -10, 9, B.bloom], [25, 7, 6, B.lilac], [29, 32, 7, B.bloom],
    [10, 42, 7, B.bloom], [-17, 36, 10, B.leaf], [-33, 40, 6, B.lime],
  ]) tree(site, ...coords);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const x = -14 + side * (i + 4);
      put(x, 0, 9, B.leaf);
      put(x, 1, 9, [B.daisy, B.poppy, B.star][i % 3]);
      put(x, 0, 10, B.step);
    }
    for (const z of [11, 16]) {
      const x = -14 + side * 3;
      fill(x, 0, z, x, 2, z, B.wood);
      put(x, 3, z, B.lamp);
      put(x, 4, z, B.step);
    }
  }
}

/** Compile once per thread. The very same signs drive relay protection and the tour. */
function build() {
  const plan = blueprint();
  const site = plan.at(0, 0);
  for (const [x, z] of [[-38, 22], [36, 16], [12, 30], [4, -6], [30, -18]]) path(site, 0, 20, x, z);
  path(site, -14, 20, -14, 5);
  path(site, -31, 22, -31, -24);
  path(site, -31, -24, -14, -34);
  path(site, -31, -8, -40, -8);
  garden(site);
  house(plan);
  for (const { id, name, position: [x, , z] } of ATTRACTIONS) {
    const ride = plan.at(x, z, ...(facades[id] ?? []));
    ride.fill(-5, -1, -4, 5, -1, 5, B.checker);
    ride.fill(-5, 0, -4, 5, 1, 5, B.air);
    rides[id](ride);
    ride.sign({ id, title: name, attraction: true }, -2, 0, 3, 5);
  }
  return plan;
}

const { columns, paintings } = build();
export { paintings };

/** Apply the blueprint after the natural terrain. */
export function stampPark(column) {
  const cells = columns.get(columnKey(column.cx, column.cz));
  if (cells) for (const [index, id] of cells) column.blocks[index] = id;
}
