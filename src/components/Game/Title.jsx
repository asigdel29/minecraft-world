// Main menu over a live view of the plaza. No account or setup is required to play.
import { showScreen, useGame } from "../../Experience/stores/gameStore";
import { useTourStore } from "../../Experience/stores/tourStore";
import { useCharacterStore } from "../../Experience/stores/characterStore";
import { useMultiplayerStore } from "../../Experience/stores/useMultiplayer";
import { loadPlayerState } from "../../Experience/controls/playerPersistence";
import { commands } from "../../Experience/controls/navigation";
import { enableAudio, playSound } from "../../utils/audioSystem";
import ShareButton from "../ShareButton/ShareButton";
import { customize } from "./content";
import { Icon } from "./Icon";
import Wordmark from "./Wordmark";

/** The profile chip reuses the player's selected colours. */
function Profile() {
  const { username, headColor, bodyColor } = useCharacterStore();
  return (
    <button className="profile" aria-label="Customize character" onClick={customize}>
      <span className="profile-pic" style={{ "--face": headColor, "--shirt": bodyColor }} />
      <span>{username || "Guest"}</span>
      <Icon name="pencil" />
    </button>
  );
}

/** Show actual readiness and connectivity rather than an artificial wait timer. */
export default function Title() {
  const progress = useGame((s) => s.progress);
  const sound = useGame((s) => s.options.sound);
  const tour = useTourStore((s) => s.startTour);
  const online = useMultiplayerStore((s) => s.online);
  const count = useMultiplayerStore((s) => (s.players?.length ?? 0) + 1);
  const start = (guided) => {
    if (sound) enableAudio(true);
    playSound("buttonClick");
    if (guided) return tour();
    const saved = loadPlayerState();
    if (saved) {
      const [x, y, z] = saved.pos;
      commands.destination = { x, y, z, yaw: saved.yaw, pitch: 0 };
    }
    showScreen("play");
  };
  return (
    <main className="title-screen">
      <header>
        <Profile />
        <div className="title-tools">
          <ShareButton />
          <button className="circle" aria-label={sound ? "Mute sound" : "Enable sound"} aria-pressed={sound}
            onClick={() => enableAudio(!sound)}><Icon name={sound ? "sound" : "muted"} /></button>
          <button className="circle" aria-label="Options" onClick={() => showScreen("options")}><Icon name="gear" /></button>
        </div>
      </header>
      <div className="title-menu">
        <Wordmark />
        <button disabled={progress !== 100} className="play-button" onClick={() => start(false)}>
          {progress === 100 ? <><Icon name="play" /> Play</> : `Loading ${progress}%`}
        </button>
        <button disabled={progress !== 100} className="tour-button" onClick={() => start(true)}>
          <Icon name="map" /> Take a tour
        </button>
      </div>
      <footer>
        <span className="presence" data-online={!!online}>{online ? `${count} online` : "Solo play"}</span>
      </footer>
    </main>
  );
}
