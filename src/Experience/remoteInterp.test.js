// Exercise the remote clock, angle wrapping and both ends of the snapshot timeline.
import { describe, it, expect } from "vitest";

import { addSnapshot, dampFraction, roomClock, samplePose, stepAngle } from "./remoteInterp";

describe("dampFraction", () => {
  it("closes none of the gap for a zero step", () => {
    expect(dampFraction(8, 0)).toBe(0);
  });

  it("closes a fraction between 0 and 1 for a normal frame", () => {
    const f = dampFraction(8, 1 / 60);
    expect(f).toBeGreaterThan(0);
    expect(f).toBeLessThan(1);
  });

  it("approaches 1 as the step grows large", () => {
    expect(dampFraction(8, 10)).toBeGreaterThan(0.99);
  });
});

describe("stepAngle", () => {
  it("moves partway toward the target", () => {
    expect(stepAngle(0, 1, 0.5)).toBeCloseTo(0.5, 5);
  });

  it("snaps to the target when t caps at 1", () => {
    expect(stepAngle(0, 1.2, 5)).toBeCloseTo(1.2, 5);
  });

  it("takes the shortest path across the +/-PI seam", () => {
    // From just below +PI toward just above -PI, the short way is to keep
    // increasing through the wrap, not to sweep back down through zero.
    const next = stepAngle(3.1, -3.1, 0.5);
    expect(next).toBeGreaterThan(3.1);
  });

  it("holds when current already equals target", () => {
    expect(stepAngle(1.5, 1.5, 0.5)).toBeCloseTo(1.5, 5);
  });
});

describe("room timeline", () => {
  const first = { x: 1, y: 48, z: 0, pitch: -0.5, yaw: 3.1, time: 1000, walking: true };
  const second = { ...first, x: 2, time: 1050, yaw: -3.1, pitch: 0.5 };

  it("draws 100 ms behind with bounded extrapolation and no frame-rate dependency", () => {
    const p = {};
    const samples = [first, second];
    expect(samplePose([], 1000, p)).toBe(false);
    samplePose(samples, 900, p);
    expect(p.x).toBe(1);
    samplePose(samples, 1125, p);
    expect(p.x).toBe(1.5);
    expect(p.pitch).toBe(0);
    expect(p.yaw).toBeCloseTo(Math.PI);
    samplePose(samples, 1200, p);
    expect(p.x).toBe(3);
    samplePose(samples, 2000, p);
    expect(p.x).toBe(4);
    expect(p.walking).toBe(false);
    samplePose(samples, 9000, p);
    expect(p.x).toBe(4);
  });

  it("does not rewind for old frames or slide the character across a teleport", () => {
    const peer = { samples: [] };
    addSnapshot(peer, first);
    addSnapshot(peer, second);
    addSnapshot(peer, first);
    addSnapshot(peer, second);
    expect(peer.samples).toHaveLength(2);
    addSnapshot(peer, { ...second, x: 100, time: 1100 });
    expect(peer.samples).toHaveLength(1);
    expect(peer.position.x).toBe(100);
    for (let i = 1; i < 100; i++) addSnapshot(peer, { ...second, time: 1100 + i * 50 });
    expect(peer.samples).toHaveLength(16);
  });

  it("uses the lowest recent round trip and can forget stale clock estimates", () => {
    const clock = roomClock();
    clock.observe(100, 608, 116);
    clock.observe(120, 990, 245);
    expect(clock.ping).toBe(16);
    expect(clock.offset).toBe(500);
    for (let n = 0; n < 12; n++) clock.observe(300, 720, 340);
    expect(clock.ping).toBe(40);
    expect(clock.offset).toBe(400);
  });
});
