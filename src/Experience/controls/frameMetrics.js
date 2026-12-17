// Sample once per second, outside React. A single slow frame never changes quality.
import { blocks } from "../../voxel/blocks.js";
import { notify, touch, useGame, views } from "../stores/gameStore.js";

const directions = ["north", "west", "south", "east"];

/** Measure visible frames and lower the distance before reducing pixel density. */
export function createMetrics() {
  const frames = [];
  const trace = [];
  let elapsed = 0;
  let traceTime = 0;
  let traceStats = "";
  let slowSeconds = 0;
  let distance;
  let autoQuality;
  let lastFrame;

  /** Each ten-second sample describes one quality level. */
  function clearTrace() {
    trace.length = 0;
    traceTime = 0;
    traceStats = "";
    if (useGame.getState().stats) useGame.setState({ stats: "" });
  }

  /** Never count time in a menu or a hidden tab. */
  function reset() {
    clearTrace();
    frames.length = 0;
    slowSeconds = 0;
    elapsed = 0;
    lastFrame = undefined;
  }

  /** Use the frame timestamp rather than the time spent waiting to enter this callback. */
  function record(game, state, active) {
    const ui = useGame.getState();
    if (ui.options.distance !== distance || ui.options.autoQuality !== autoQuality) {
      distance = ui.options.distance;
      autoQuality = ui.options.autoQuality;
      game.distance = distance;
      reset();
    }
    if (!active || document.hidden) {
      if (lastFrame !== undefined) reset();
      return;
    }
    const now = document.timeline?.currentTime ?? state.clock.elapsedTime * 1000;
    const ms = now - (lastFrame ?? now);
    lastFrame = now;
    if (ms <= 0) return;
    frames.push(ms);
    elapsed += ms;
    if (ui.debug) {
      trace.push(ms);
      traceTime += ms;
      if (traceTime >= 10000) {
        trace.sort((a, b) => a - b);
        traceStats = `10 s / ${trace.length} frames / p99 ${trace[Math.ceil(trace.length * 0.99) - 1].toFixed(1)} ms`;
        trace.length = 0;
        traceTime = 0;
      }
    } else if (trace.length || traceStats) clearTrace();
    if (elapsed < 1000) return;
    frames.sort((a, b) => a - b);
    const p = (q) => frames[Math.ceil(q * frames.length) - 1];
    const { x, y, z, yaw } = game.player;
    if (ui.debug) {
      const facing = directions[Math.round(yaw / (Math.PI / 2)) & 3];
      const hit = game.hit;
      const stats = [
        `XYZ ${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`,
        `Column ${Math.floor(x / 16)} ${Math.floor(z / 16)} / ${facing} / ${views[ui.view]}`,
        hit ? `Target ${hit.x} ${hit.y} ${hit.z} / ${blocks[hit.id].name}` : "Target out of reach",
        `${Math.round(frames.length * 1000 / elapsed)} FPS / p50 ${p(0.5).toFixed(1)} ms / p99 ${p(0.99).toFixed(1)} ms`,
        `Ping ${game.network?.ping ?? "-"} ms / ${game.queued} queued sections`,
        `${state.gl.info.render.calls} draws / ${game.distance} columns / ${state.gl.getPixelRatio().toFixed(2)}x`,
        traceStats,
      ].filter(Boolean).join("\n");
      useGame.setState({ stats });
    }
    // Do not punish a stable 60 Hz panel for failing to present a 120 Hz frame.
    const budget = touch || p(0.1) >= 14 ? 1000 / 60 : 1000 / 120;
    slowSeconds = autoQuality && p(0.95) > budget + 1 ? slowSeconds + elapsed / 1000 : 0;
    if (slowSeconds >= 3 && (game.distance > 2 || state.gl.getPixelRatio() > 0.75)) {
      if (game.distance > 2) {
        game.distance--;
        notify(`View distance reduced to ${game.distance} for smoother play.`);
      } else {
        useGame.setState({ pixelRatio: Math.max(0.75, state.gl.getPixelRatio() - 0.25) });
        notify("Resolution reduced for smoother play.");
      }
      slowSeconds = 0;
      clearTrace();
    }
    frames.length = 0;
    elapsed = 0;
  }
  return { record, reset };
}
