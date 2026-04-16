import type { Note, TimingResult, TimingRating, Sheet } from '../music/types';
import { sameNote, samePitchClass } from '../music/NoteUtils';
import { durationToBeats } from '../music/types';

export interface TimingThresholds {
  perfect: number;  // ms
  good: number;     // ms
  window: number;   // ms — max deviation to still count as a hit
}

const DEFAULT_THRESHOLDS: TimingThresholds = {
  perfect: 15,
  good: 35,
  window: 100,
};

export interface BeatEvent {
  beatIndex: number;
  expectedNote: Note | null;
  expectedTimeS: number; // seconds (AudioContext time)
}

export interface OnsetEvent {
  timeS: number; // seconds (AudioContext time)
  detectedNote: Note | null;
}

/**
 * Build a list of expected beat events from a Sheet.
 * Returns absolute times relative to a start time, given a BPM.
 */
export function buildBeatGrid(sheet: Sheet, startTimeS: number): BeatEvent[] {
  const events: BeatEvent[] = [];
  const beatDurationS = 60 / sheet.tempo; // seconds per quarter note
  let currentTimeS = startTimeS;
  let beatIndex = 0;

  for (const measure of sheet.measures) {
    for (const beat of measure.beats) {
      events.push({
        beatIndex,
        expectedNote: beat.note,
        expectedTimeS: currentTimeS,
      });
      const durationInBeats = durationToBeats(beat.duration, beat.dotted);
      currentTimeS += durationInBeats * beatDurationS;
      beatIndex++;
    }
  }

  return events;
}

/**
 * Match an onset to the nearest expected beat within the timing window.
 */
export function matchOnset(
  onset: OnsetEvent,
  beatGrid: BeatEvent[],
  matchedBeats: Set<number>,
  thresholds: TimingThresholds = DEFAULT_THRESHOLDS
): TimingResult | null {
  let bestMatch: BeatEvent | null = null;
  let bestDistance = Infinity;

  for (const beat of beatGrid) {
    if (matchedBeats.has(beat.beatIndex)) continue;

    const distanceMs = Math.abs(onset.timeS - beat.expectedTimeS) * 1000;
    if (distanceMs < bestDistance && distanceMs <= thresholds.window) {
      bestDistance = distanceMs;
      bestMatch = beat;
    }
  }

  if (!bestMatch) return null;

  const deviationMs = (onset.timeS - bestMatch.expectedTimeS) * 1000;
  const absDeviation = Math.abs(deviationMs);

  let pitchCorrect = false;
  if (bestMatch.expectedNote === null) {
    // Rest — any note is wrong
    pitchCorrect = false;
  } else if (onset.detectedNote === null) {
    pitchCorrect = false;
  } else {
    // Allow same pitch class (octave errors are common with pitch detection)
    pitchCorrect = samePitchClass(onset.detectedNote, bestMatch.expectedNote)
      || sameNote(onset.detectedNote, bestMatch.expectedNote);
  }

  let rating: TimingRating;
  if (!pitchCorrect && onset.detectedNote !== null) {
    rating = 'wrong_note';
  } else if (absDeviation <= thresholds.perfect) {
    rating = 'perfect';
  } else if (absDeviation <= thresholds.good) {
    rating = 'good';
  } else if (deviationMs < 0) {
    rating = 'early';
  } else {
    rating = 'late';
  }

  matchedBeats.add(bestMatch.beatIndex);

  return {
    beatIndex: bestMatch.beatIndex,
    expectedNote: bestMatch.expectedNote,
    detectedNote: onset.detectedNote,
    pitchCorrect,
    expectedTimeMs: bestMatch.expectedTimeS * 1000,
    detectedTimeMs: onset.timeS * 1000,
    deviationMs: Math.round(deviationMs),
    rating,
  };
}

/**
 * Find beats that were missed (no onset detected within the window).
 */
export function findMissedBeats(
  beatGrid: BeatEvent[],
  matchedBeats: Set<number>,
  currentTimeS: number
): TimingResult[] {
  const results: TimingResult[] = [];

  for (const beat of beatGrid) {
    if (matchedBeats.has(beat.beatIndex)) continue;
    if (beat.expectedNote === null) continue; // Rests aren't "missed"

    // Only mark as missed if we're past the timing window
    const windowS = DEFAULT_THRESHOLDS.window / 1000;
    if (currentTimeS > beat.expectedTimeS + windowS) {
      matchedBeats.add(beat.beatIndex);
      results.push({
        beatIndex: beat.beatIndex,
        expectedNote: beat.expectedNote,
        detectedNote: null,
        pitchCorrect: false,
        expectedTimeMs: beat.expectedTimeS * 1000,
        detectedTimeMs: null,
        deviationMs: null,
        rating: 'missed',
      });
    }
  }

  return results;
}
