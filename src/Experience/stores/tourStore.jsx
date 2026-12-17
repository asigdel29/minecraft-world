// Every stop uses the same eye ray as normal play, including the guestbook and rides.
import { create } from "zustand";
import { paintings } from "../../voxel/structures/park.js";
import { commands, viewpoint } from "../controls/navigation.js";
import { showScreen, useGame } from "./gameStore.js";

/** Teleport without waiting for a camera animation or for the network. */
function visit(current) {
  commands.destination = viewpoint(paintings[current]);
  useGame.setState({ view: 0 });
  useTourStore.setState({ current });
}

export const useTourStore = create((set, get) => ({
  current: 0,
  /** Begin at the lobby print. */
  startTour() {
    showScreen("tour");
    visit(0);
  },
  /** Stop at the ends of the route. */
  next() {
    visit(Math.min(paintings.length - 1, get().current + 1));
  },
  /** Return to a previous viewpoint. */
  previous() {
    visit(Math.max(0, get().current - 1));
  },
  /** Leave the visitor in front of this print. */
  endTour() {
    showScreen("play");
  },
}));
