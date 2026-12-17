// Keep the centre free for aiming. Touch controls and the hotbar use separate hit areas.
import { useCharacterStore } from "../../Experience/stores/characterStore";
import { useMultiplayerStore } from "../../Experience/stores/useMultiplayer";
import { cycleView, showScreen, touch, useGame, views } from "../../Experience/stores/gameStore";
import ChatOverlay from "../Chat/ChatOverlay";
import OrientationHint from "../OrientationHint/OrientationHint";
import TouchControls from "../TouchControls/TouchControls";
import { Hotbar } from "./Inventory";
import { Icon } from "./Icon";

const hints = touch
  ? ["Use the left stick to move", "Drag to look", "Hold to break. Tap to place.", "Tap the backpack for blocks"]
  : ["W A S D   to move", "Move the mouse to look", "Left click to break  /  Right click to place", "E   to open inventory"];

/** The presence list is driven by joins and leaves, never by motion snapshots. */
function Players() {
  const local = useCharacterStore((s) => s.username);
  const peers = useMultiplayerStore((s) => s.players);
  return (
    <aside className="player-list panel" aria-label="Players">
      <h2>Players</h2>
      <p>{local || "Guest"} (you)</p>
      {peers?.map(({ slot, character }) => <p key={slot}>{character.username}</p>)}
    </aside>
  );
}

/** Keep each reading short enough for a phone and update only the stats overlay. */
function FrameStats() {
  const stats = useGame((s) => s.stats);
  return (
    <div className="debug" aria-label="Frame stats">
      {stats ? stats.split("\n").map((line, i) => <p key={i}>{line}</p>) : "Measuring frames..."}
    </div>
  );
}

/** Only show one instruction at a time; a readable sign always takes priority. */
export default function Hud() {
  const hud = useGame((s) => s.hud);
  const list = useGame((s) => s.list);
  const flight = useGame((s) => s.flight);
  const debug = useGame((s) => s.debug);
  const screen = useGame((s) => s.screen);
  const hint = useGame((s) => s.hint);
  const target = useGame((s) => s.target);
  const locked = useGame((s) => s.locked);
  const view = useGame((s) => s.view);
  if (!hud && screen !== "chat") return null;
  const chat = screen === "chat";
  const prompt = target ? `${touch ? "Use" : "Right-click"}: ${target.title}` : hints[hint];
  return (
    <>
      {!chat && <div className="reticle" aria-hidden="true" />}
      {debug && <FrameStats />}
      {list && <Players />}
      {!chat && <div className="hud-tools">
        {flight && <span className="flight"><Icon name="wing" /> Flying</span>}
        {touch && <button className="circle" aria-label={`Change camera: ${views[view]}`} onClick={cycleView}>
          <Icon name="camera" />
        </button>}
        <button className="circle" aria-label="Open chat" onClick={() => showScreen("chat")}><Icon name="chat" /></button>
        <button className="circle" aria-label="Pause" onClick={() => showScreen("pause")}><Icon name="pause" /></button>
      </div>}
      {!chat && <div className="belt">
        {prompt && <p className="prompt" aria-live="polite">{prompt}</p>}
        {!touch && !locked && <p className="prompt">Click the scene to capture the mouse</p>}
        <Hotbar />
      </div>}
      {touch && !chat && <><OrientationHint /><TouchControls /></>}
      <ChatOverlay />
    </>
  );
}
