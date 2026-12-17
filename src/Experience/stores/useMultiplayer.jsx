// Keep presence changes and the bounded world log separate from motion updates.
import { useEffect } from "react";
import { create } from "zustand";
import { appendLog, clampChat, roomUrl } from "./multiplayerProtocol.js";
import { connectRoom } from "./roomConnection.js";
import { useCharacterStore } from "./characterStore.jsx";
import { notify } from "./gameStore.js";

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

/** Couple network lifetime to the voxel scene rather than any particular menu. */
export function useMultiplayer(game) {
  useEffect(() => {
    const room = connectRoom(game, roomUrl(import.meta.env.VITE_MULTIPLAYER_HOST), {
      character: useCharacterStore.getState,
      roster: (online, players) => useMultiplayerStore.setState({ online, players }),
      log: useMultiplayerStore.getState().pushLog,
      notice: notify,
    });
    game.network = room;
    useMultiplayerStore.setState({ chat: room.chat });
    const unsubscribe = useCharacterStore.subscribe((state, previous) => {
      if (state.username !== previous.username || state.headColor !== previous.headColor ||
          state.bodyColor !== previous.bodyColor || state.legColor !== previous.legColor) room.profile();
    });
    return () => {
      unsubscribe();
      room.dispose();
      useMultiplayerStore.setState({ chat: null });
      game.network = null;
    };
  }, [game]);
}
