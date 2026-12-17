// Keep presence changes and the bounded world log separate from motion updates.
import { useEffect } from "react";
import { create } from "zustand";
import { appendLog, clampChat } from "./multiplayerProtocol.js";
import { columnKey, indexOf } from "../../voxel/chunk.js";

/** The title, HUD and guestbook share one roster and one activity log. */
export const useMultiplayerStore = create((set, get) => ({
  online: false,
  players: [],
  activityLog: [],
  chat: null,
  /** Record a presence change, command response or chat line. */
  pushLog: (entry) =>
    set((s) => ({
      activityLog: appendLog(s.activityLog, { ...entry, ts: Date.now() }),
    })),

  /** The room echoes delivered messages. Mark offline messages explicitly. */
  sendChat: (username, text) => {
    const clean = clampChat(text).trim();
    if (!clean || get().chat?.(clean)) return;
    get().pushLog({ type: "chat", id: "local", text: `${username} (solo): ${clean}` });
  },
}));

/** Keep solo edits in the same sparse column map used by terrain jobs. */
export function useMultiplayer(game) {
  useEffect(() => {
    game.network = {
      peers: new Map(),
      move() {},
      request() {},
      forget() {},
      edit(x, y, z, block) {
        const key = columnKey(x >> 4, z >> 4);
        const cells = game.edits.get(key) ?? new Map();
        cells.set(indexOf(x, y, z), block);
        game.edits.set(key, cells);
        game.world.setBlock(x, y, z, block);
        game.stream.changed(x, y, z);
      },
    };
    return () => { game.network = null; };
  }, [game]);
}
