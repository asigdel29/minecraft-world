// Tour buttons move to real viewpoints rather than steering a separate camera.
import { useTourStore } from "../../Experience/stores/tourStore";
import { paintings } from "../../voxel/structures/park.js";
import { openPrint } from "../Game/content";

/** Keep the current page accessible without requiring a pointer lock. */
export default function TourControls() {
  const { current, previous, next, endTour } = useTourStore();
  const panel = paintings[current];
  return (
    <nav className="tour panel" aria-label="Park tour">
      <button className="close-button" aria-label="End tour" onClick={endTour}>&times;</button>
      <p className="eyebrow">Park tour &nbsp; {current + 1} / {paintings.length}</p>
      <h2 aria-live="polite">{panel.title}</h2>
      <div className="tour-actions">
        <button className="tile-button" disabled={current === 0} onClick={previous}>Previous</button>
        <button className="tile-button primary" onClick={() => openPrint(panel)}>Open</button>
        {current < paintings.length - 1
          ? <button className="tile-button" onClick={next}>Next</button>
          : <button className="tile-button" onClick={endTour}>Explore</button>}
      </div>
    </nav>
  );
}
