import { create } from "zustand";

export interface ScrollState {
  hero: number;
  intro: number;
  setHero: (v: number) => void;
  setIntro: (v: number) => void;
}

export const useScrollStore = create<ScrollState>((set) => ({
  hero: 0,
  intro: 0,
  setHero: (v) => set({ hero: v }),
  setIntro: (v) => set({ intro: v }),
}));
