import { create } from 'zustand';
import type { Note } from '@/lib/music/types';

interface PitchInfo {
  note: Note;
  frequency: number;
  cents: number;
  clarity: number;
}

interface AudioState {
  micActive: boolean;
  currentPitch: PitchInfo | null;
  latencyOffsetMs: number;

  setMicActive: (active: boolean) => void;
  setCurrentPitch: (pitch: PitchInfo | null) => void;
  setLatencyOffset: (ms: number) => void;
}

export const useAudioStore = create<AudioState>((set) => ({
  micActive: false,
  currentPitch: null,
  latencyOffsetMs: 0,

  setMicActive: (active) => set({ micActive: active }),
  setCurrentPitch: (pitch) => set({ currentPitch: pitch }),
  setLatencyOffset: (ms) => set({ latencyOffsetMs: ms }),
}));
