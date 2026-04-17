import { getAudioContext } from './AudioEngine';

export type OnsetCallback = (time: number, amplitude: number) => void;

let workletNode: AudioWorkletNode | null = null;
let fallbackProcessor: ScriptProcessorNode | null = null;
let workletRegistered = false;

// Bass bandpass filter nodes (30–500 Hz)
let bassHighpass: BiquadFilterNode | null = null;
let bassLowpass: BiquadFilterNode | null = null;

/**
 * Start onset detection using AudioWorklet (precise audio-thread timing).
 * The worklet auto-calibrates noise floor during the first ~0.5s of silence.
 * Falls back to ScriptProcessorNode if AudioWorklet is unavailable.
 */
export async function startOnsetDetection(
  source: MediaStreamAudioSourceNode,
  onOnset: OnsetCallback,
): Promise<void> {
  stopOnsetDetection();

  const ctx = getAudioContext();

  // Bass bandpass filter: only 30–500 Hz passes through
  bassHighpass = ctx.createBiquadFilter();
  bassHighpass.type = 'highpass';
  bassHighpass.frequency.value = 30;
  bassHighpass.Q.value = 0.7;

  bassLowpass = ctx.createBiquadFilter();
  bassLowpass.type = 'lowpass';
  bassLowpass.frequency.value = 500;
  bassLowpass.Q.value = 0.7;

  // Chain: source → highpass → lowpass → detector
  source.connect(bassHighpass);
  bassHighpass.connect(bassLowpass);

  // Try AudioWorklet first (precise timing on audio thread)
  try {
    if (!workletRegistered) {
      await ctx.audioWorklet.addModule('/worklets/onset-worklet.js');
      workletRegistered = true;
    }
    workletNode = new AudioWorkletNode(ctx, 'onset-processor');

    workletNode.port.onmessage = (e) => {
      if (e.data.type === 'onset') {
        onOnset(e.data.time, e.data.amplitude);
      } else if (e.data.type === 'calibrated') {
        console.log(
          `[onset] calibrated: noiseFloor=${e.data.noiseFloor.toFixed(5)} threshold=${e.data.threshold.toFixed(5)} (${e.data.samples} samples)`
        );
      } else if (e.data.type === 'debug') {
        console.log(
          `[onset-debug] t=${e.data.time.toFixed(2)} rms=${e.data.rms.toFixed(5)} prevRms=${e.data.prevRms.toFixed(5)} jump=${e.data.jump.toFixed(5)} noiseFloor=${e.data.noiseFloor.toFixed(5)} threshold=${e.data.threshold.toFixed(5)}`
        );
      }
    };

    bassLowpass.connect(workletNode);
    workletNode.connect(ctx.destination);
    console.log('[onset] AudioWorklet onset detector started (bass bandpass 30–500 Hz)');
    return;
  } catch (err) {
    console.warn('[onset] AudioWorklet unavailable, falling back to ScriptProcessorNode', err);
  }

  // Fallback: ScriptProcessorNode (main-thread timing, less precise)
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  fallbackProcessor = ctx.createScriptProcessor(1024, 1, 1);

  let lastOnsetTime = 0;
  const minInterval = 0.10;
  let lastDebugLog = 0;
  let prevSmooth = 0;
  const smoothAlpha = 0.3;

  // Adaptive noise floor (fallback)
  let calibrating = true;
  const calibrationStart = ctx.currentTime;
  const calibrationDuration = 0.5;
  const calibrationSamples: number[] = [];
  let noiseFloor = 0;
  const noiseMultiplier = 5.0;

  // Hold-off / envelope tracking (same logic as worklet)
  let onsetPeak = 0;
  let envelopePeak = 0;
  let holdoff = false;
  const decayRatio = 0.35;
  const retriggerRatio = 2.5;

  fallbackProcessor.onaudioprocess = (e) => {
    const data = e.inputBuffer.getChannelData(0);
    let sumSquares = 0;
    for (let i = 0; i < data.length; i++) {
      sumSquares += data[i] * data[i];
    }
    const rms = Math.sqrt(sumSquares / data.length);
    const smoothRms = smoothAlpha * rms + (1 - smoothAlpha) * prevSmooth;

    const now = ctx.currentTime;

    // Calibration
    if (calibrating) {
      calibrationSamples.push(rms);
      if (now - calibrationStart >= calibrationDuration) {
        const sorted = calibrationSamples.slice().sort((a, b) => a - b);
        const p90Index = Math.floor(sorted.length * 0.9);
        noiseFloor = sorted[p90Index] || 0.001;
        calibrating = false;
        console.log(`[onset-fallback] calibrated: noiseFloor=${noiseFloor.toFixed(5)} threshold=${(noiseFloor * noiseMultiplier).toFixed(5)}`);
      }
      prevSmooth = smoothRms;
      return;
    }

    // Envelope tracking
    if (smoothRms > envelopePeak) {
      envelopePeak = smoothRms;
    } else {
      envelopePeak *= 0.995;
    }

    // Hold-off check
    if (holdoff && smoothRms < onsetPeak * decayRatio) {
      holdoff = false;
      envelopePeak = smoothRms;
    }

    const threshold = noiseFloor * noiseMultiplier;
    const jump = smoothRms - prevSmooth;

    if (now - lastDebugLog > 1.0) {
      lastDebugLog = now;
      console.log(`[onset-debug] t=${now.toFixed(2)} rms=${smoothRms.toFixed(5)} jump=${jump.toFixed(5)} threshold=${threshold.toFixed(5)} holdoff=${holdoff}`);
    }

    const pastMinInterval = now - lastOnsetTime > minInterval;

    if (pastMinInterval && smoothRms > threshold && jump > 0) {
      let fire = false;

      if (!holdoff) {
        if (jump > noiseFloor * 2 && smoothRms > prevSmooth * 1.8) {
          fire = true;
        }
      } else {
        // During hold-off: only fire on a very strong new attack
        if (jump > envelopePeak * 0.5 && smoothRms > prevSmooth * retriggerRatio) {
          fire = true;
        }
      }

      if (fire) {
        lastOnsetTime = now;
        onsetPeak = smoothRms;
        envelopePeak = smoothRms;
        holdoff = true;
        onOnset(now, smoothRms);
      }
    }

    prevSmooth = smoothRms;
  };

  bassLowpass.connect(fallbackProcessor);
  fallbackProcessor.connect(ctx.destination);
  console.log('[onset] ScriptProcessorNode onset detector started (fallback, bass bandpass 30–500 Hz)');
}

export function stopOnsetDetection(): void {
  if (workletNode) {
    workletNode.port.close();
    workletNode.disconnect();
    workletNode = null;
  }
  if (fallbackProcessor) {
    fallbackProcessor.disconnect();
    fallbackProcessor = null;
  }
  if (bassHighpass) {
    bassHighpass.disconnect();
    bassHighpass = null;
  }
  if (bassLowpass) {
    bassLowpass.disconnect();
    bassLowpass = null;
  }
}
