// Visitors open an attraction directly from its print or a matching URL.
import { create } from "zustand";

export const useParkNav = create((set) => ({
  mode: "park",
  attractionId: null,
  enter: (id) => set({ mode: "page", attractionId: id }),
  exit: () => set({ mode: "park", attractionId: null }),
}));
