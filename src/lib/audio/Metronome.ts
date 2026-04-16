import * as Tone from 'tone';

export interface MetronomeCallbacks {
  onBeat: (beatIndex: number, time: number) => void;
  onMeasure?: (measureIndex: number) => void;
}

let transport: typeof Tone.getTransport | null = null;
let repeatId: number | null = null;
let synth: Tone.Synth | null = null;
let beatCount = 0;
let beatsPerMeasure = 4;
let callbacks: MetronomeCallbacks | null = null;

function ensureSynth(): Tone.Synth {
  if (!synth) {
    synth = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 },
    }).toDestination();
    synth.volume.value = -10;
  }
  return synth;
}

export function setTempo(bpm: number): void {
  Tone.getTransport().bpm.value = bpm;
}

export function getTempo(): number {
  return Tone.getTransport().bpm.value;
}

export function setTimeSignature(numerator: number): void {
  beatsPerMeasure = numerator;
}

export function startMetronome(
  bpm: number,
  cbs: MetronomeCallbacks,
  timeSignatureNumerator = 4
): void {
  stopMetronome();

  const s = ensureSynth();
  const t = Tone.getTransport();
  t.bpm.value = bpm;
  beatsPerMeasure = timeSignatureNumerator;
  callbacks = cbs;
  beatCount = 0;

  repeatId = t.scheduleRepeat((time) => {
    // Accent on beat 1
    const isDownbeat = beatCount % beatsPerMeasure === 0;
    const note = isDownbeat ? 'C5' : 'G4';
    s.triggerAttackRelease(note, '32n', time);

    // Call the beat callback
    callbacks?.onBeat(beatCount, time);

    if (isDownbeat) {
      callbacks?.onMeasure?.(Math.floor(beatCount / beatsPerMeasure));
    }

    beatCount++;
  }, '4n') as unknown as number;

  t.start();
}

export function stopMetronome(): void {
  const t = Tone.getTransport();
  if (repeatId !== null) {
    t.clear(repeatId);
    repeatId = null;
  }
  t.stop();
  t.position = 0;
  beatCount = 0;
  callbacks = null;
}

export function getMetronomeRunning(): boolean {
  return Tone.getTransport().state === 'started';
}

/** Get the current transport time in seconds */
export function getTransportTime(): number {
  return Tone.getTransport().seconds;
}
