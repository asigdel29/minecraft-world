// UI transitions and durable preferences. Frame-by-frame values never enter this store.
import { create } from "zustand";
import { blocks, initialBar, itemId } from "../../voxel/blocks.js";
import { isCoarsePointer } from "../controls/orientation.js";
import { resetInput } from "../controls/inputState.js";
import { commands } from "../controls/navigation.js";
import { useModalStore } from "./modalStore.jsx";
import { useParkNav } from "../park/parkStore.js";

const STORAGE_KEY = "anu-park:controls:v1";
export const touch = isCoarsePointer();
export const views = ["First person", "Behind", "Front"];
export const ranges = {
  distance: ["Render distance", 2, 12, 1],
  fov: ["Field of view", 50, 100, 1],
  sensitivity: ["Look sensitivity", 0.2, 3, 0.1],
  effects: ["Sound effects", 0, 1, 0.05],
  music: ["Music", 0, 1, 0.05],
  scale: ["Interface size", 0.8, 1.3, 0.05],
};
const defaults = {
  distance: touch ? 4 : 8, fov: 70, sensitivity: 1, effects: 0.45, music: 0.25, scale: 1,
  invert: false, bob: false, sound: false, autoQuality: true,
};

/** Discard invalid settings independently, including stale ids from earlier palettes. */
export function preferences(saved) {
  const options = { ...defaults };
  for (const key of Object.keys(options)) {
    const value = saved?.options?.[key];
    if (ranges[key]) {
      const [, min, max, step] = ranges[key];
      if (Number.isFinite(value) && value >= min && value <= max && (step !== 1 || Number.isInteger(value))) {
        options[key] = value;
      }
    } else if (typeof value === "boolean") options[key] = value;
  }
  const bar = initialBar.map((id, index) => {
    const value = saved?.bar?.[index];
    return Number.isInteger(value) && value > 0 && blocks[value] ? itemId(value) : id;
  });
  return { options, bar };
}

/** Storage is optional in private windows. */
function readPreferences() {
  try {
    return preferences(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return preferences();
  }
}

export const useGame = create(() => ({
  ...readPreferences(),
  screen: "title", returnTo: "title", slot: 0, view: 0, flight: false,
  hud: true, list: false, debug: false, locked: false, hint: 0,
  progress: 0, error: "", notice: "", target: null, stats: "", pixelRatio: null,
}));

useGame.subscribe(({ bar, options }, previous) => {
  if (previous.bar === bar && previous.options === options) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ bar, options }));
  } catch {
    // Keep the in-page preferences even when storage is unavailable.
  }
});

/** Commit one control without changing other options. */
export function setOption(key, value) {
  useGame.setState(({ options, pixelRatio }) => ({
    options: { ...options, [key]: value },
    pixelRatio: key === "distance" || key === "autoQuality" ? null : pixelRatio,
  }));
}

/** Keyboard and touch use the same order for all three camera modes. */
export function cycleView() {
  useGame.setState(({ view }) => ({ view: (view + 1) % views.length }));
}

/** Select a slot or assign a picked inventory item to it. */
export function selectSlot(slot, id) {
  const { bar } = useGame.getState();
  if (!Number.isInteger(slot) || slot < 0 || slot >= bar.length) return;
  if (!id || !blocks[id]) useGame.setState({ slot });
  else useGame.setState({ slot, bar: bar.map((b, i) => i === slot ? itemId(id) : b) });
}

/** Suppress input beneath every overlay, including deep-linked content pages. */
export function playing() {
  return useGame.getState().screen === "play" && !useModalStore.getState().isModalOpen &&
    useParkNav.getState().mode === "park";
}

/** A key held when a menu opens must not walk the player after it closes. */
export function releaseControls() {
  resetInput();
  commands.action = null;
  commands.flight = false;
  if (document.pointerLockElement) document.exitPointerLock?.();
  useGame.setState({ list: false, locked: false });
}

/** Leave the game canvas focusable when the browser declines pointer lock. */
export function lockPointer() {
  const canvas = document.querySelector(".world canvas");
  if (touch || !canvas || !playing()) return;
  canvas.focus({ preventScroll: true });
  if (document.pointerLockElement || !canvas.requestPointerLock) return;
  try {
    const request = canvas.requestPointerLock({ unadjustedMovement: true });
    request?.catch(() => {
      if (playing() && !document.pointerLockElement) canvas.requestPointerLock()?.catch(() => {});
    });
  } catch {
    // Drag-to-look is always available when pointer lock is not.
  }
}

/** Set the active DOM surface before releasing the mouse so Escape cannot open two menus. */
export function showScreen(screen) {
  const previous = useGame.getState().screen;
  useGame.setState(screen === "options" ? { screen, returnTo: previous } : { screen });
  if (screen !== "play") releaseControls();
  else lockPointer();
}

/** Advance the next relevant hint without repeating completed steps. */
export function learned(step) {
  if (useGame.getState().hint === step) useGame.setState({ hint: step + 1 });
}

let noticeTimer;

/** Replace stale feedback rather than queuing a stack over the game. */
export function notify(notice) {
  clearTimeout(noticeTimer);
  useGame.setState({ notice });
  noticeTimer = setTimeout(() => useGame.setState({ notice: "" }), 2400);
}
