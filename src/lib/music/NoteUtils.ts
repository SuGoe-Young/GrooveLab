import type { Note, PitchClass } from './types';

const PITCH_CLASSES: PitchClass[] = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
];

/** Convert MIDI number to Note */
export function midiToNote(midi: number): Note {
  const octave = Math.floor(midi / 12) - 1;
  const pitchIndex = midi % 12;
  return {
    pitch: PITCH_CLASSES[pitchIndex],
    octave,
    midiNumber: midi,
  };
}

/** Convert Note to MIDI number */
export function noteToMidi(pitch: PitchClass, octave: number): number {
  const pitchIndex = PITCH_CLASSES.indexOf(pitch);
  return (octave + 1) * 12 + pitchIndex;
}

/** Convert frequency (Hz) to MIDI number (fractional) */
export function frequencyToMidi(freq: number): number {
  return 12 * Math.log2(freq / 440) + 69;
}

/** Convert frequency to nearest Note + cents deviation */
export function frequencyToNote(freq: number): { note: Note; cents: number } {
  const midiFloat = frequencyToMidi(freq);
  const midiRounded = Math.round(midiFloat);
  const cents = Math.round((midiFloat - midiRounded) * 100);
  return {
    note: midiToNote(midiRounded),
    cents,
  };
}

/** Format note as display string, e.g. "E2" */
export function noteToString(note: Note): string {
  return `${note.pitch}${note.octave}`;
}

/** Check if two notes are the same pitch (ignoring octave) */
export function samePitchClass(a: Note, b: Note): boolean {
  return a.pitch === b.pitch;
}

/** Check if two notes are identical (pitch + octave) */
export function sameNote(a: Note, b: Note): boolean {
  return a.midiNumber === b.midiNumber;
}
