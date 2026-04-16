import { create } from 'zustand';
import type { TimingResult } from '@/lib/music/types';

interface AnalysisState {
  results: TimingResult[];
  currentBeatIndex: number;

  addResult: (result: TimingResult) => void;
  addResults: (results: TimingResult[]) => void;
  setCurrentBeatIndex: (index: number) => void;
  reset: () => void;
}

export const useAnalysisStore = create<AnalysisState>((set) => ({
  results: [],
  currentBeatIndex: 0,

  addResult: (result) =>
    set((state) => ({ results: [...state.results, result] })),
  addResults: (results) =>
    set((state) => ({ results: [...state.results, ...results] })),
  setCurrentBeatIndex: (index) => set({ currentBeatIndex: index }),
  reset: () => set({ results: [], currentBeatIndex: 0 }),
}));
