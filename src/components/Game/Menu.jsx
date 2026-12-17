// Menus use native modal focus and leave the live world visible behind them.
import { useEffect, useRef } from "react";
import { ranges, setOption, showScreen, touch, useGame } from "../../Experience/stores/gameStore";
import { useTourStore } from "../../Experience/stores/tourStore";
import { commands, start } from "../../Experience/controls/navigation";
import { enableAudio } from "../../utils/audioSystem";
import { Inventory } from "./Inventory";
import { Icon } from "./Icon";
import { customize } from "./content";

const tips = touch ? [
  ["Left stick", "Move"], ["Drag", "Look"], ["Tap", "Place"], ["Hold", "Break"],
  ["Wing", "Toggle flight"], ["Use", "Read sign"],
] : [
  ["WASD", "Move"], ["Mouse", "Look"], ["Space ×2", "Toggle flight"], ["Shift", "Sneak / down"],
  ["Ctrl", "Sprint"], ["Left click", "Break"], ["Right click", "Place / read"], ["Middle click", "Pick"],
  ["E", "Inventory"], ["T", "Chat"], ["F5", "Camera"], ["Tab", "Players"],
];

/** Expose every preference on one screen and apply it as the visitor adjusts it. */
function Options({ close }) {
  const options = useGame((s) => s.options);
  const debug = useGame((s) => s.debug);
  return (
    <section className="options">
      <header className="dialog-heading">
        <h2>Options</h2>
        <button className="close-button" aria-label="Close options" onClick={close}>&times;</button>
      </header>
      <div className="dialog-body">
        {Object.entries(ranges).map(([key, [label, min, max, step]]) => (
          <label key={key}>
            {label}
            <input type="range" min={min} max={max} step={step} value={options[key]}
              onChange={(event) => setOption(key, event.target.valueAsNumber)} />
            <output>{key === "distance" || key === "fov" ? options[key] : `${Math.round(options[key] * 100)}%`}</output>
          </label>
        ))}
        <div className="checks">
          {[["invert", "Invert Y"], ["bob", "View bob"], ["sound", "Audio"], ["autoQuality", "Auto quality"]].map(([key, label]) => (
            <label key={key}>
              <input type="checkbox" checked={options[key]} onChange={(event) => {
                if (key === "sound") enableAudio(event.target.checked);
                else setOption(key, event.target.checked);
              }} /> {label}
            </label>
          ))}
          <label>
            <input type="checkbox" checked={debug}
              onChange={(event) => useGame.setState({ debug: event.target.checked })} /> Frame stats
          </label>
        </div>
        <button className="tile-button primary wide" onClick={close}>Done</button>
      </div>
    </section>
  );
}

/** Give non-keyboard visitors access to the tour, options and identity. */
function Pause({ close }) {
  const tour = useTourStore((s) => s.startTour);
  return (
    <section className="pause">
      <header className="dialog-heading">
        <h2>Paused</h2>
        <button className="close-button" onClick={close} aria-label="Close menu">&times;</button>
      </header>
      <div className="dialog-body">
        <button className="tile-button primary wide" onClick={close}><Icon name="play" /> Resume</button>
        <div className="choices">
          <button className="tile-button" onClick={tour}>Take a tour</button>
          <button className="tile-button" onClick={() => showScreen("options")}>Options</button>
          <button className="tile-button" onClick={customize}>Character</button>
          <button className="tile-button" onClick={() => {
            commands.destination = start;
            close();
          }}>Respawn</button>
        </div>
        <dl className="shortcuts">{tips.map(([key, label]) => (
          <div key={key}><dt>{key}</dt><dd>{label}</dd></div>
        ))}</dl>
        <button className="text-button" onClick={() => {
          commands.destination = start;
          useGame.setState({ view: 0, hud: true });
          showScreen("title");
        }}>Title screen</button>
      </div>
    </section>
  );
}

/** Inventory and pause return to play; options return to the surface that opened them. */
export default function Menu({ screen }) {
  const dialog = useRef();
  const back = useGame((s) => s.returnTo);
  const close = () => showScreen(screen === "options" ? back : "play");
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog ref={dialog} className={`game-dialog ${screen}-dialog`} aria-label={screen}
      onCancel={(event) => { event.preventDefault(); close(); }}
      onClick={(event) => { if (event.target === dialog.current) close(); }}>
      {screen === "inventory" ? <Inventory /> : screen === "options" ? <Options close={close} /> : <Pause close={close} />}
    </dialog>
  );
}
