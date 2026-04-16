export type PitchClass =
  | 'C' | 'C#' | 'D' | 'D#' | 'E' | 'F'
  | 'F#' | 'G' | 'G#' | 'A' | 'A#' | 'B';

export interface Note {
  pitch: PitchClass;
  octave: number;
  midiNumber: number;
}

export type NoteDuration = '1' | '1/2' | '1/4' | '1/8' | '1/16' | '1/4T' | '1/8T';

export interface Beat {
  note: Note | null; // null = rest
  duration: NoteDuration;
  dotted?: boolean;
  tied?: boolean;
  tab?: {
    string: 1 | 2 | 3 | 4;
    fret: number;
  };
}

export interface Measure {
  beats: Beat[];
}

export interface Sheet {
  id: string;
  title: string;
  titleZh?: string;
  author?: string;
  tempo: number;
  timeSignature: [number, number];
  measures: Measure[];
  metadata?: {
    description?: string;
    descriptionZh?: string;
    difficulty?: 1 | 2 | 3 | 4 | 5;
    tags?: string[];
  };
}

export type TimingRating = 'perfect' | 'good' | 'early' | 'late' | 'missed' | 'wrong_note';

export interface TimingResult {
  beatIndex: number;
  expectedNote: Note | null;
  detectedNote: Note | null;
  pitchCorrect: boolean;
  expectedTimeMs: number;
  detectedTimeMs: number | null;
  deviationMs: number | null;
  rating: TimingRating;
}

/** Duration in beats (quarter note = 1) */
export function durationToBeats(duration: NoteDuration, dotted?: boolean): number {
  const base: Record<NoteDuration, number> = {
    '1': 4,
    '1/2': 2,
    '1/4': 1,
    '1/8': 0.5,
    '1/16': 0.25,
    '1/4T': 2 / 3,
    '1/8T': 1 / 3,
  };
  const value = base[duration];
  return dotted ? value * 1.5 : value;
}
