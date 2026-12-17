// Capture look and block actions directly from the canvas, never from DOM controls.
import { commands } from "./navigation.js";
import { input, look, resetInput } from "./inputState.js";
import { lockPointer, playing, selectSlot, showScreen, useGame } from "../stores/gameStore.js";

/** Mouse lock, drag fallback, and a single touch that can become a tap, hold or look gesture. */
export function bindPointer(canvas) {
  let finger = null;
  let timer;
  let drag = false;
  let fallback = !canvas.requestPointerLock;
  let moved = false;
  const cancel = () => {
    clearTimeout(timer);
    finger = null;
    drag = false;
    commands.action = null;
    resetInput();
  };
  const lockChanged = () => {
    const locked = document.pointerLockElement === canvas;
    if (useGame.getState().locked && !locked && playing()) showScreen("pause");
    useGame.setState({ locked });
    if (locked) fallback = false;
    if (!locked) cancel();
  };
  const down = (event) => {
    if (!playing()) return;
    if (event.pointerType !== "mouse") {
      if (finger) return;
      canvas.setPointerCapture(event.pointerId);
      finger = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, held: false };
      timer = setTimeout(() => {
        if (!finger || finger.moved || !playing()) return;
        finger.held = true;
        commands.action = "break";
        input.break = true;
      }, 320);
      return;
    }
    if (event.button === 0 && !document.pointerLockElement) {
      drag = true;
      moved = false;
      if (!fallback) lockPointer();
      return;
    }
    const action = ["break", "pick", "place"][event.button];
    if (!action) return;
    commands.action = action;
    if (action !== "pick") input[action] = true;
    event.preventDefault();
  };
  const mouse = (event) => {
    if (!playing() || (!drag && document.pointerLockElement !== canvas)) return;
    if (event.movementX || event.movementY) moved = true;
    look.x += event.movementX;
    look.y += event.movementY;
  };
  const move = (event) => {
    if (event.pointerId !== finger?.id || !playing()) return;
    const dx = event.clientX - finger.x;
    const dy = event.clientY - finger.y;
    if (!finger.moved && dx * dx + dy * dy < 25) return;
    finger.moved = true;
    finger.x = event.clientX;
    finger.y = event.clientY;
    look.x += dx * 1.8;
    look.y += dy * 1.8;
    clearTimeout(timer);
  };
  const up = (event) => {
    if (event.pointerType === "mouse") {
      if (event.button === 0) {
        if (fallback && drag && !moved && playing() && event.type === "pointerup") commands.action = "break";
        drag = false;
        input.break = false;
      } else if (event.button === 2) input.place = false;
      return;
    }
    if (event.pointerId !== finger?.id) return;
    if (!finger.moved && !finger.held && event.type === "pointerup" && playing()) commands.action = "place";
    clearTimeout(timer);
    finger = null;
    input.break = false;
  };
  const wheel = (event) => {
    if (!playing()) return;
    event.preventDefault();
    selectSlot((useGame.getState().slot + Math.sign(event.deltaY) + 9) % 9);
  };
  const abort = new AbortController();
  const options = { signal: abort.signal };
  canvas.addEventListener("contextmenu", (event) => event.preventDefault(), options);
  canvas.addEventListener("pointerdown", down, options);
  canvas.addEventListener("pointermove", move, options);
  canvas.addEventListener("wheel", wheel, { ...options, passive: false });
  document.addEventListener("mousemove", mouse, options);
  document.addEventListener("pointerlockchange", lockChanged, options);
  document.addEventListener("pointerlockerror", () => {
    if (!document.pointerLockElement) fallback = true;
  }, options);
  window.addEventListener("pointerup", up, options);
  window.addEventListener("pointercancel", up, options);
  window.addEventListener("blur", cancel, options);
  return () => {
    abort.abort();
    cancel();
  };
}
