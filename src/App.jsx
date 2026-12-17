// The canvas persists across menus, gallery prints, URL changes and tour stops.
import { lazy, Suspense } from "react";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import Modal from "./components/Modal/Modal";
import Title from "./components/Game/Title";
import Hud from "./components/Game/Hud";
import Menu from "./components/Game/Menu";
import { useModalStore } from "./Experience/stores/modalStore";
import { useGame } from "./Experience/stores/gameStore";
import "./App.scss";

const Experience = lazy(() => import("./Experience/Experience"));

/** Keep gameplay input and overlays mutually exclusive. */
export default function App() {
  const screen = useGame((s) => s.screen);
  const notice = useGame((s) => s.notice);
  const scale = useGame((s) => s.options.scale);
  const error = useGame((s) => s.error);
  const modal = useModalStore((s) => s.isModalOpen);
  return (
    <>
      <Suspense fallback={null}><Experience /></Suspense>
      <div className="game-ui" style={{ "--gui": scale }}>
        {!modal && <>
          {screen === "title" && <Title />}
          {(screen === "play" || screen === "chat") && <Hud />}
          {["inventory", "options", "pause"].includes(screen) && <Menu key={screen} screen={screen} />}
        </>}
        <Modal />
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <div className="failure panel" role="alert">{error}
          <button className="tile-button" onClick={() => location.reload()}>Reload</button>
        </div>}
      </div>
      <Analytics />
      <SpeedInsights />
    </>
  );
}
