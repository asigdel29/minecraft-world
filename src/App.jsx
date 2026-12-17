// The canvas persists across menus, gallery prints, URL changes and tour stops.
import { lazy, Suspense, useEffect } from "react";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import Modal from "./components/Modal/Modal";
import ParkPageOverlay from "./components/ParkPageOverlay/ParkPageOverlay";
import TourControls from "./components/TourControls/TourControls";
import Title from "./components/Game/Title";
import Hud from "./components/Game/Hud";
import Menu from "./components/Game/Menu";
import { openPrint } from "./components/Game/content";
import { resolveRoute, routeForId } from "./Experience/park/parkRoutes";
import { useParkNav } from "./Experience/park/parkStore";
import { useModalStore } from "./Experience/stores/modalStore";
import { useGame } from "./Experience/stores/gameStore";
import { commands, viewpoint } from "./Experience/controls/navigation";
import { paintings } from "./voxel/structures/park";
import "./App.scss";

const Experience = lazy(() => import("./Experience/Experience"));

/** Back and Forward navigate without writing a duplicate entry to history. */
function useRoutes() {
  useEffect(() => {
    const navigate = () => {
      const id = resolveRoute(location.pathname);
      const panel = paintings.find((print) => print.id === id);
      if (panel) {
        useModalStore.getState().closeModal();
        commands.destination = viewpoint(panel);
        useGame.setState({ screen: "play", view: 0 });
        openPrint(panel);
      } else if (useParkNav.getState().mode !== "park") useParkNav.getState().exit();
    };
    navigate();
    window.addEventListener("popstate", navigate);
    const unsubscribe = useParkNav.subscribe(({ attractionId }) => {
      const path = routeForId(attractionId) ?? "/";
      if (path !== location.pathname) history.pushState(null, "", path);
    });
    return () => {
      window.removeEventListener("popstate", navigate);
      unsubscribe();
    };
  }, []);
}

/** Keep gameplay input and overlays mutually exclusive. */
export default function App() {
  useRoutes();
  const screen = useGame((s) => s.screen);
  const notice = useGame((s) => s.notice);
  const scale = useGame((s) => s.options.scale);
  const error = useGame((s) => s.error);
  const page = useParkNav((s) => s.mode === "page");
  const modal = useModalStore((s) => s.isModalOpen);
  return (
    <>
      <Suspense fallback={null}><Experience /></Suspense>
      <div className="game-ui" style={{ "--gui": scale }}>
        {!page && !modal && <>
          {screen === "title" && <Title />}
          {screen === "tour" && <TourControls />}
          {(screen === "play" || screen === "chat") && <Hud />}
          {["inventory", "options", "pause"].includes(screen) && <Menu key={screen} screen={screen} />}
        </>}
        {page && <ParkPageOverlay />}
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
