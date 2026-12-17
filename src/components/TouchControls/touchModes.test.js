import { describe, it, expect } from "vitest";

import {
  controlsForParkMode,
  CONTROLS_ROAM,
  CONTROLS_FLIGHT,
  CONTROLS_HIDDEN,
} from "./touchModes";

describe("controlsForParkMode", () => {
  it("shows movement controls while roaming the park", () => {
    expect(controlsForParkMode("park")).toBe(CONTROLS_ROAM);
  });

  it("uses flight controls while flying", () => {
    expect(controlsForParkMode("flying")).toBe(CONTROLS_FLIGHT);
  });

  it("hides the controls while an attraction page is open", () => {
    expect(controlsForParkMode("page")).toBe(CONTROLS_HIDDEN);
  });

  it("falls back to movement controls for unknown modes", () => {
    expect(controlsForParkMode(undefined)).toBe(CONTROLS_ROAM);
    expect(controlsForParkMode("bogus")).toBe(CONTROLS_ROAM);
  });
});
