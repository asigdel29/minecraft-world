// Own one socket, its live roster and the edit stream for one canvas.
import {
  PING_INTERVAL, SEND_INTERVAL, VERSION, chatEnvelope, clampChat, packColumn,
  packEdit, packMove, packPing, parseMessage, unpack,
} from "./multiplayerProtocol.js";
import { sanitizeCharacterUpdate } from "./characterValidation.js";
import { sharedEdits } from "./sharedEdits.js";
import { addSnapshot, roomClock } from "../remoteInterp.js";

/** Keep movement off the UI store. Report only roster, connection and message changes. */
export function connectRoom(game, url, ui) {
  const edits = sharedEdits(game);
  const peers = new Map();
  let clock = roomClock();
  let slot;
  let socket;
  let retry;
  let stopped = false;
  let delay = 500;
  let lastPong = 0;
  let nextPing = 0;
  let nextMove = 0;

  /** A stale, closed or congested socket is not a place to queue minutes of player input. */
  function send(packet) {
    if (socket?.readyState !== WebSocket.OPEN) return false;
    if (socket.bufferedAmount > 256 * 1024) {
      socket.close();
      return false;
    }
    socket.send(packet);
    return true;
  }

  /** Send the current look on connection or on save, never with movement. */
  function profile() {
    const character = sanitizeCharacterUpdate(ui.character());
    send(JSON.stringify({ type: "join", version: VERSION, character }));
  }

  /** Ask for complete column baselines after any offline interval. */
  function request(cx, cz) {
    if (slot) send(packColumn(cx, cz));
  }

  /** Only a v2 acknowledgement enables network writes. An old relay leaves the game in solo mode. */
  function presence(data) {
    if (!Number.isInteger(data?.slot) || data.slot < 1 || data.slot > 65535) return;
    const id = data.slot;
    if (data.type === "join" && data.self && data.version === VERSION) {
      if (slot) return;
      slot = id;
      delay = 500;
      clock = roomClock();
      lastPong = Date.now();
      nextPing = lastPong + PING_INTERVAL;
      send(packPing(lastPong));
      edits.reconnect();
      for (const entry of game.stream.entries.values()) request(entry.cx, entry.cz);
      ui.roster(true, []);
      return;
    }
    if (!slot) return;
    const peer = peers.get(id);
    if (data.type === "join" && id !== slot) {
      const character = sanitizeCharacterUpdate(data.character);
      if (!character.username) return;
      const visitor = peer ?? { slot: id, samples: [], position: null };
      visitor.character = character;
      peers.set(id, visitor);
      if (!peer && !data.present) ui.log({ type: "join", id, text: `${character.username} joined the park` });
    } else if (data.type === "leave" && peer) {
      peers.delete(id);
      ui.log({ type: "leave", id, text: `${peer.character.username} left the park` });
    } else if (data.type === "chat" && (peer || id === slot)) {
      const text = clampChat(data.text).trim();
      if (!text) return;
      if (peer) peer.bubble = { text, until: Date.now() + 5000 };
      ui.log({ type: "chat", id, text: `${peer?.character.username ?? "You"}: ${text}` });
      return;
    } else return;
    ui.roster(true, Array.from(peers.values()));
  }

  /** Batches and single packets share the same per-visitor clock. */
  function pose(packet) {
    const peer = peers.get(packet.slot);
    if (peer) addSnapshot(peer, packet);
  }

  /** The WebSocket preserves the order assigned in the room. Never echo an incoming operation. */
  function message({ data }) {
    if (typeof data === "string") return presence(parseMessage(data));
    if (!slot) return;
    const packet = unpack(data);
    if (!packet) return;
    switch (packet.type) {
      case "pose":
        pose(packet);
        break;
      case "poses":
        packet.poses.forEach(pose);
        break;
      case "pong":
        lastPong = Date.now();
        clock.observe(packet.sent, packet.time, lastPong);
        break;
      case "column":
        edits.snapshot(packet);
        break;
      case "ack":
      case "reject":
        edits.receive(packet, slot);
        if (packet.type === "reject") ui.notice("That edit was not accepted.");
        break;
      case "reset":
        edits.reset(packet.op);
        ui.notice("The park was restored.");
        break;
    }
  }

  /** Continue locally, then reconcile with the room rather than replaying disconnected edits. */
  function disconnected() {
    if (slot) {
      edits.expire(Infinity);
      ui.notice("Offline. Edits stay local until the park reconnects.");
    }
    socket = null;
    slot = null;
    peers.clear();
    ui.roster(false, []);
    if (stopped) return;
    retry = setTimeout(connect, delay + Math.random() * delay * 0.25);
    delay = Math.min(15000, delay * 2);
  }

  /** A failed handshake or missing pongs trigger the same bounded reconnect path. */
  function connect() {
    lastPong = Date.now();
    try {
      socket = new WebSocket(url);
      socket.binaryType = "arraybuffer";
      socket.onopen = profile;
      socket.onmessage = message;
      socket.onclose = disconnected;
    } catch {
      disconnected();
    }
  }

  /** Use a clock independent of the render loop so the acknowledgement deadline also applies in menus. */
  function maintain() {
    const now = Date.now();
    if (edits.expire(now)) ui.notice("An edit timed out and was undone.");
    if (!socket) return;
    if (now - lastPong > PING_INTERVAL * 5) {
      close();
      disconnected();
    } else if (slot && now >= nextPing) {
      nextPing = now + PING_INTERVAL;
      send(packPing(now));
    }
  }

  /** A late event from a closed canvas must not mutate its replacement. */
  function close() {
    if (!socket) return;
    socket.onopen = socket.onmessage = socket.onclose = null;
    socket.close();
    socket = null;
  }

  const timer = url ? setInterval(maintain, 100) : null;
  if (url) connect();

  return {
    peers, request, profile,
    /** The debug display reports the best recent round trip. */
    get ping() { return slot ? clock.ping : null; },
    /** Convert this frame to the same timeline as the remote poses. */
    serverTime() { return Date.now() + clock.offset; },
    /** Keep offline edits across unloads until a real room becomes available. */
    forget(key) { if (slot) edits.forget(key); },
    /** Publish without accumulating drift on refresh rates that are not multiples of 20. */
    move(p, walking) {
      const now = performance.now();
      if (!slot || now < nextMove) return;
      nextMove = Math.max(nextMove + SEND_INTERVAL, now + SEND_INTERVAL * 0.5);
      send(packMove(p, walking));
    },
    /** Always show the local effect, even if there is no relay configured. */
    edit(x, y, z, block) {
      const change = edits.local(x, y, z, block, !!slot, Date.now());
      if (slot) send(packEdit(change));
    },
    /** Chat uses the same socket as the world. The relay supplies the player name. */
    chat(text) {
      return !!slot && send(JSON.stringify(chatEnvelope(undefined, text)));
    },
    /** Dispose only this connection, including any delayed reconnect. */
    dispose() {
      stopped = true;
      clearTimeout(retry);
      clearInterval(timer);
      close();
      peers.clear();
      ui.roster(false, []);
    },
  };
}
