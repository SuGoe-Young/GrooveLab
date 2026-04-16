import { create } from 'zustand';
import type { Sheet } from '@/lib/music/types';

export type SessionPhase = 'idle' | 'count-in' | 'playing' | 'finished';

interface SessionState {
  sheet: Sheet | null;
  tempo: number;
  phase: SessionPhase;
  startTimeS: number; // AudioContext time when playing started

  setSheet: (sheet: Sheet) => void;
  setTempo: (bpm: number) => void;
  setPhase: (phase: SessionPhase) => void;
  setStartTime: (t: number) => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  sheet: null,
  tempo: 80,
  phase: 'idle',
  startTimeS: 0,

  setSheet: (sheet) => set({ sheet, tempo: sheet.tempo }),
  setTempo: (bpm) => set({ tempo: bpm }),
  setPhase: (phase) => set({ phase }),
  setStartTime: (t) => set({ startTimeS: t }),
}));
