// Gameplay shortcuts share one gate with the keyboard and pointer movement paths.
import { useEffect } from "react";
import { input, resetInput } from "./inputState.js";
import { bindPointer } from "./pointer.js";
import { commands } from "./navigation.js";
import { cycleView, learned, playing, selectSlot, showScreen, useGame } from "../stores/gameStore.js";
import { useModalStore } from "../stores/modalStore.jsx";
import { useParkNav } from "../park/parkStore.js";

const keys = {
  KeyW: "forward", ArrowUp: "forward", KeyS: "back", ArrowDown: "back",
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  Space: "jump", ShiftLeft: "sneak", ShiftRight: "sneak", ControlLeft: "run", ControlRight: "run",
};

/** Attach once. Double taps latch until release, and browser repeats never toggle flight. */
export function useKeyboard(canvas) {
  useEffect(() => {
    const unbind = bindPointer(canvas);
    let lastSpace = -Infinity;
    let lastForward = -Infinity;
    let sprint = false;
    const down = (event) => {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.metaKey) return;
      const nav = useParkNav.getState();
      if (nav.mode === "flying" && event.code === "Escape") nav.exit();
      if (useModalStore.getState().isModalOpen || nav.mode !== "park") return;
      const { code } = event;
      const state = useGame.getState();
      if (code === "Escape" && !event.repeat && state.screen !== "title") {
        event.preventDefault();
        if (state.screen === "options") showScreen(state.returnTo);
        else showScreen(state.screen === "play" ? "pause" : "play");
        return;
      }
      if (event.target?.matches?.("input, textarea, select, [contenteditable=true]")) return;
      if (state.screen === "inventory" && code === "KeyE" && !event.repeat) showScreen("play");
      if (state.screen !== "play") return;
      if (keys[code]) {
        event.preventDefault();
        if (event.repeat) return;
        const now = performance.now();
        if (code === "Space") {
          if (now - lastSpace <= 280) {
            commands.flight = true;
            lastSpace = -Infinity;
          } else lastSpace = now;
        }
        if (code === "KeyW") {
          if (now - lastForward <= 280) sprint = input.run = true;
          lastForward = now;
        }
        input[keys[code]] = true;
        return;
      }
      if (event.repeat && ["F1", "F3", "F5", "Tab"].includes(code)) event.preventDefault();
      if (!playing() || event.repeat) return;
      if (/^Digit[1-9]$/.test(code)) selectSlot(Number(code.slice(-1)) - 1);
      else if (code === "KeyE") {
        learned(3);
        showScreen("inventory");
      } else if (code === "KeyT") showScreen("chat");
      else if (code === "Tab") useGame.setState({ list: true });
      else if (code === "F1") useGame.setState({ hud: !state.hud });
      else if (code === "F3") useGame.setState({ debug: !state.debug });
      else if (code === "F5") cycleView();
      else return;
      event.preventDefault();
    };
    const up = (event) => {
      const { code } = event;
      if (code === "Tab") useGame.setState({ list: false });
      if (code === "KeyW" && sprint) {
        input.run = event.ctrlKey;
        sprint = false;
      }
      if (keys[code]) input[keys[code]] = false;
    };
    const clear = () => {
      sprint = false;
      lastSpace = lastForward = -Infinity;
      resetInput();
      useGame.setState({ list: false });
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      unbind();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
    };
  }, [canvas]);
}
