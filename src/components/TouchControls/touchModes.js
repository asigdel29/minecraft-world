// Reading hides the controls. Creative flight repurposes jump and sneak.
export const CONTROLS_ROAM = "roam";
export const CONTROLS_FLIGHT = "flight";
export const CONTROLS_HIDDEN = "hidden";

export const controlsForParkMode = (mode) => {
  if (mode === "flying") return CONTROLS_FLIGHT;
  if (mode === "page") return CONTROLS_HIDDEN;
  return CONTROLS_ROAM;
};
