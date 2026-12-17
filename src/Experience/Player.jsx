// The controller orders input, fixed physics, interpolated view and edits before the draw.
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { clearSpawn, DT, EYE, playerAt, tick } from "../voxel/physics.js";
import { raycast } from "../voxel/raycast.js";
import { paintingAt } from "../voxel/protectedCells.js";
import { input, look } from "./controls/inputState.js";
import { useKeyboard } from "./controls/useKeyboard.js";
import { commands, start, viewFov } from "./controls/navigation.js";
import { SAVE_INTERVAL_SEC, savePlayerState } from "./controls/playerPersistence.js";
import { act } from "./controls/actions.js";
import { createMetrics } from "./controls/frameMetrics.js";
import { learned, playing, useGame } from "./stores/gameStore.js";
import { useCharacterStore } from "./stores/characterStore.jsx";
import { footstep } from "../utils/footsteps.js";
import Avatar from "./voxel/Avatar";
import Feedback from "./voxel/Feedback";

/** Set a title composition around the actual house, not a second pre-rendered scene. */
function overview(camera, time) {
  const portrait = camera.aspect <= 1;
  const drift = Math.sin(time * 0.08) * 0.6;
  const fov = portrait ? Math.min(84, 44 / camera.aspect) : 53;
  camera.position.set(2 + drift, 60, 41);
  const center = Math.atan2(camera.position.x + 13.5, 35.5);
  const offset = portrait ? 0 : Math.atan(camera.aspect * 0.18);
  camera.rotation.set(portrait ? 0.085 : -0.025, center + offset, 0, "YXZ");
  return fov;
}

/** Pull either orbit view toward the eyes when there is a wall behind the camera. */
function placeCamera(game, camera, pose, direction, probe, ui, dt) {
  const { view, options } = ui;
  const { yaw, pitch, stride, motion } = pose;
  const bob = options.bob && !game.reducedMotion ? Math.sin(stride * 4) * 0.045 * motion : 0;
  camera.position.set(pose.x, pose.y + EYE + bob, pose.z);
  direction.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  if (view) {
    probe.copy(direction).multiplyScalar(view === 2 ? 1 : -1);
    const wall = raycast(game.world, camera.position, probe, 4.5, true);
    camera.position.addScaledVector(probe, wall ? Math.max(0, wall.distance - 0.16) : 4.5);
  }
  camera.rotation.set(view === 2 ? -pitch : pitch, yaw + (view === 2 ? Math.PI : 0), 0, "YXZ");
  const sprint = input.run && motion > 0.05 && !game.reducedMotion;
  const target = viewFov(options.fov * (sprint ? 1.15 : 1), camera.aspect);
  return camera.fov + (target - camera.fov) * (1 - Math.exp(-dt * 14));
}

/** Process button edges before repeat timers, even for a click shorter than one frame. */
function interact(game, eye, direction, now, ui) {
  const hit = raycast(game.world, eye, direction);
  const panel = paintingAt(hit);
  if (panel !== ui.target) useGame.setState({ target: panel });
  game.hit = hit;
  const held = input.break ? "break" : input.place ? "place" : null;
  const action = commands.action || (now >= game.repeatAt ? held : null);
  commands.action = null;
  if (!action) return;
  game.repeatAt = now + (action === "break" ? 0.3 : 0.2);
  act(game, hit, action, now);
}

/** One simulation and one camera, independent of React render frequency. */
export default function Player({ game }) {
  const canvas = useThree((state) => state.gl.domElement);
  useKeyboard(canvas);
  const character = useCharacterStore();
  const view = useGame((s) => s.view);
  const { record, reset } = useMemo(createMetrics, []);
  useEffect(() => {
    document.addEventListener("visibilitychange", reset);
    return () => document.removeEventListener("visibilitychange", reset);
  }, [reset]);
  const pose = useRef({ ...game.player, motion: 0 });
  const sim = useMemo(() => ({
    time: 0, savedAt: 0, previous: new Vector3().copy(game.player), eye: new Vector3(),
    direction: new Vector3(), probe: new Vector3(),
  }), [game]);
  useFrame((state, dt) => {
    const { camera, clock } = state;
    const ui = useGame.getState();
    const p = game.player;
    if (commands.destination) {
      const { x, y, z, yaw, pitch } = commands.destination;
      Object.assign(p, playerAt(x, y, z, yaw, pitch));
      sim.previous.copy(p);
      sim.time = game.lastStep = 0;
      game.checkSpawn = true;
      commands.destination = null;
      useGame.setState({ flight: false, target: null });
    }
    if (commands.time !== null) {
      game.time = commands.time;
      commands.time = null;
    }
    const active = playing() && !!game.world.getColumn(Math.floor(p.x / 16), Math.floor(p.z / 16));
    record(game, state, active);
    if (active) {
      if (game.checkSpawn) {
        if (!clearSpawn(game.world, p)) {
          commands.destination = start;
          return;
        }
        game.checkSpawn = false;
        sim.previous.copy(p);
      }
      if (commands.flight) {
        p.flying = !p.flying;
        p.vy = 0;
        commands.flight = false;
        useGame.setState({ flight: p.flying });
      }
      const rate = 0.0023 * ui.options.sensitivity;
      p.yaw -= look.x * rate;
      p.yaw = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw));
      p.pitch = Math.min(1.56, Math.max(-1.56, p.pitch + look.y * rate * (ui.options.invert ? 1 : -1)));
      if (look.x || look.y) learned(1);
      look.x = look.y = 0;
      if (input.forward || input.back || input.left || input.right) learned(0);
      sim.time += Math.min(dt, 0.15);
      while (sim.time >= DT) {
        sim.previous.copy(p);
        tick(game.world, p, input);
        sim.time -= DT;
      }
      footstep(game);
      if (p.grounded && clock.elapsedTime - sim.savedAt >= SAVE_INTERVAL_SEC) {
        sim.savedAt = clock.elapsedTime;
        savePlayerState(p, p.yaw);
      }
    } else {
      commands.action = null;
      game.hit = null;
      sim.previous.copy(p);
    }
    const a = sim.time / DT;
    const current = pose.current;
    current.x = sim.previous.x + (p.x - sim.previous.x) * a;
    current.y = sim.previous.y + (p.y - sim.previous.y) * a;
    current.z = sim.previous.z + (p.z - sim.previous.z) * a;
    current.yaw = p.yaw;
    current.pitch = p.pitch;
    current.flying = p.flying;
    current.stride = p.stride;
    const walking = input.forward || input.back || input.left || input.right;
    current.motion += ((walking ? 1 : 0) - current.motion) * Math.min(1, dt * 14);
    const title = ui.screen === "title" || (ui.screen === "options" && ui.returnTo === "title");
    const fov = title ? overview(camera, game.reducedMotion ? 0 : clock.elapsedTime)
      : placeCamera(game, camera, current, sim.direction, sim.probe, ui, dt);
    if (Math.abs(camera.fov - fov) > 0.001) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (active) {
      sim.eye.set(current.x, current.y + EYE, current.z);
      interact(game, sim.eye, sim.direction, clock.elapsedTime, ui);
    }
    game.network?.move(p, active && walking);
  }, -3);
  return (
    <>
      <Avatar pose={pose} character={character} visible={view !== 0} />
      <Feedback game={game} character={character} />
    </>
  );
}
