// Frame stats must describe one continuous quality level, even after a pause.
import { afterEach, describe, expect, it, vi } from "vitest";
import { setOption, useGame } from "../stores/gameStore.js";
import { createMetrics } from "./frameMetrics.js";

/** Supply deterministic presentation times without depending on the display refresh rate. */
function display() {
  const { record } = createMetrics();
  const game = { player: { x: 0, y: 48, z: 0, yaw: 0 }, queued: 0 };
  const gl = { getPixelRatio: () => useGame.getState().pixelRatio ?? 1, info: { render: { calls: 12 } } };
  let now = 0;
  useGame.setState({ debug: true });
  const frame = (ms, active = true) => {
    now += ms;
    record(game, { gl, clock: { elapsedTime: now / 1000 } }, active);
  };
  frame(0);
  return { game, frame };
}

describe("frame quality", () => {
  afterEach(() => {
    useGame.setState(useGame.getInitialState(), true);
    vi.useRealTimers();
  });

  it("reduces distance before resolution and restores both when the visitor pins quality", () => {
    vi.useFakeTimers();
    setOption("distance", 3);
    const { game, frame } = display();
    for (let i = 0; i < 120; i++) frame(25);
    expect(game.distance).toBe(2);
    expect(useGame.getState().pixelRatio).toBeNull();
    for (let i = 0; i < 120; i++) frame(25);
    expect(useGame.getState().pixelRatio).toBe(0.75);
    for (let i = 0; i < 400; i++) frame(25);
    expect(useGame.getState().stats).toContain("10 s / 400 frames / p99 25.0 ms");
    setOption("autoQuality", false);
    for (let i = 0; i < 200; i++) frame(25);
    expect(game.distance).toBe(3);
    expect(useGame.getState().pixelRatio).toBeNull();
  });

  it("excludes time in menus and reports the nearest-rank p99 of a full ten seconds", () => {
    setOption("autoQuality", false);
    const { frame } = display();
    for (let i = 0; i < 150; i++) frame(50);
    frame(2000, false);
    frame(9000);
    for (let i = 0; i < 490; i++) frame(20);
    expect(useGame.getState().stats).not.toContain("10 s /");
    for (let i = 0; i < 6; i++) frame(35);
    expect(useGame.getState().stats).toContain("10 s / 496 frames / p99 35.0 ms");
    frame(1, false);
    expect(useGame.getState().stats).toBe("");
  });
});
