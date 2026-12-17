// Independent pointer captures allow walking, looking and jumping at the same time.
import { useEffect, useRef } from "react";
import { input, resetInput } from "../../Experience/controls/inputState";
import { commands } from "../../Experience/controls/navigation";
import { useParkNav } from "../../Experience/park/parkStore";
import { useGame } from "../../Experience/stores/gameStore";
import { controlsForParkMode, CONTROLS_FLIGHT, CONTROLS_HIDDEN } from "./touchModes";
import { Icon } from "../Game/Icon";

/** A lost capture must release a held action even outside the button. */
function hold(key) {
  return {
    onPointerDown(event) {
      event.currentTarget.setPointerCapture(event.pointerId);
      input[key] = true;
    },
    onLostPointerCapture() { input[key] = false; },
  };
}

/** The outer ring of the stick requests sprint. Flight reuses jump and sneak. */
export default function TouchControls() {
  const thumb = useRef();
  const stick = useRef();
  const mode = useParkNav((s) => s.mode);
  const flying = useGame((s) => s.flight);
  const target = useGame((s) => s.target);
  useEffect(() => resetInput, []);
  const controls = controlsForParkMode(mode);
  if (controls === CONTROLS_HIDDEN) return null;
  if (controls === CONTROLS_FLIGHT) {
    return <button className="belt tile-button" onClick={() => useParkNav.getState().exit()}>Cancel flight</button>;
  }
  const update = (event) => {
    if (stick.current?.id !== event.pointerId) return;
    const { x, y, radius } = stick.current;
    const dx = (event.clientX - x) / radius;
    const dy = (event.clientY - y) / radius;
    const length = Math.hypot(dx, dy);
    const scale = radius * 0.68 / Math.max(1, length);
    thumb.current.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
    input.forward = dy < -0.23;
    input.back = dy > 0.23;
    input.left = dx < -0.23;
    input.right = dx > 0.23;
    input.run = length > 0.97;
  };
  const start = (event) => {
    if (stick.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    stick.current = { id: event.pointerId, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, radius: rect.width / 2 };
    event.currentTarget.setPointerCapture(event.pointerId);
    update(event);
  };
  const end = () => {
    stick.current = null;
    thumb.current.style.transform = "none";
    input.forward = input.back = input.left = input.right = input.run = false;
  };
  return (
    <div className="touch-controls">
      <button className="joystick" aria-label="Move" onPointerDown={start} onPointerMove={update} onLostPointerCapture={end}>
        <span ref={thumb} />
      </button>
      <div className="touch-actions">
        {target && <button className="touch-use" onClick={() => { commands.action = "place"; }}>Use</button>}
        <button aria-label="Toggle flight" aria-pressed={flying} onClick={() => { commands.flight = true; }}><Icon name="wing" /></button>
        <button aria-label={flying ? "Fly up" : "Jump"} {...hold("jump")}><Icon name="up" /></button>
        <button aria-label={flying ? "Fly down" : "Sneak"} {...hold("sneak")}><Icon name="down" /></button>
      </div>
    </div>
  );
}
