import { PitchDetector as Pitchy } from 'pitchy';
import { frequencyToNote } from '../music/NoteUtils';
import type { Note } from '../music/types';

export interface PitchResult {
  note: Note;
  frequency: number;
  cents: number;
  clarity: number;
}

const MIN_CLARITY = 0.85;
const MIN_FREQUENCY = 30; // Below bass low B (30.87 Hz)
const MAX_FREQUENCY = 500; // Above bass high range

export function createPitchDetector(analyser: AnalyserNode): () => PitchResult | null {
  const bufferLength = analyser.fftSize;
  const buffer = new Float32Array(bufferLength);
  const detector = Pitchy.forFloat32Array(bufferLength);
  const sampleRate = analyser.context.sampleRate;

  return function detect(): PitchResult | null {
    analyser.getFloatTimeDomainData(buffer);

    // Check if there's any significant signal
    let maxAmplitude = 0;
    for (let i = 0; i < bufferLength; i++) {
      const abs = Math.abs(buffer[i]);
      if (abs > maxAmplitude) maxAmplitude = abs;
    }
    if (maxAmplitude < 0.01) return null; // Too quiet

    const [frequency, clarity] = detector.findPitch(buffer, sampleRate);

    if (clarity < MIN_CLARITY) return null;
    if (frequency < MIN_FREQUENCY || frequency > MAX_FREQUENCY) return null;

    const { note, cents } = frequencyToNote(frequency);

    return { note, frequency, cents, clarity };
  };
}
