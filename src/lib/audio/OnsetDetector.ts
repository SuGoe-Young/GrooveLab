import { getAudioContext } from './AudioEngine';

export type OnsetCallback = (time: number, amplitude: number) => void;

let workletNode: AudioWorkletNode | null = null;
let workletRegistered = false;

export async function startOnsetDetection(
  source: MediaStreamAudioSourceNode,
  onOnset: OnsetCallback,
  threshold = 0.05
): Promise<void> {
  const ctx = getAudioContext();

  if (!workletRegistered) {
    try {
      await ctx.audioWorklet.addModule('/worklets/onset-worklet.js');
      workletRegistered = true;
    } catch {
      // Fallback: use ScriptProcessorNode for Safari
      startOnsetDetectionFallback(source, onOnset, threshold);
      return;
    }
  }

  stopOnsetDetection();

  workletNode = new AudioWorkletNode(ctx, 'onset-processor');
  workletNode.port.postMessage({ type: 'setThreshold', value: threshold });

  workletNode.port.onmessage = (e) => {
    if (e.data.type === 'onset') {
      onOnset(e.data.time, e.data.amplitude);
    }
  };

  source.connect(workletNode);
  workletNode.connect(ctx.destination); // Required for processing to run
}

export function stopOnsetDetection(): void {
  if (workletNode) {
    workletNode.disconnect();
    workletNode = null;
  }
  stopFallback();
}

// Fallback for browsers without AudioWorklet
let fallbackProcessor: ScriptProcessorNode | null = null;

function startOnsetDetectionFallback(
  source: MediaStreamAudioSourceNode,
  onOnset: OnsetCallback,
  threshold: number
): void {
  const ctx = getAudioContext();
  // eslint-disable-next-line @typescript-eslint/no-deprecated
  fallbackProcessor = ctx.createScriptProcessor(2048, 1, 1);

  let envelope = 0;
  let isAbove = false;
  let lastOnsetTime = 0;
  const attackCoeff = 0.1;
  const releaseCoeff = 0.001;
  const releaseThreshold = threshold * 0.4;
  const minInterval = 0.05;

  fallbackProcessor.onaudioprocess = (e) => {
    const data = e.inputBuffer.getChannelData(0);
    let sumSquares = 0;
    for (let i = 0; i < data.length; i++) {
      sumSquares += data[i] * data[i];
    }
    const rms = Math.sqrt(sumSquares / data.length);

    if (rms > envelope) {
      envelope += attackCoeff * (rms - envelope);
    } else {
      envelope += releaseCoeff * (rms - envelope);
    }

    const now = ctx.currentTime;
    if (!isAbove && envelope > threshold) {
      if (now - lastOnsetTime > minInterval) {
        isAbove = true;
        lastOnsetTime = now;
        onOnset(now, envelope);
      }
    }
    if (isAbove && envelope < releaseThreshold) {
      isAbove = false;
    }
  };

  source.connect(fallbackProcessor);
  fallbackProcessor.connect(ctx.destination);
}

function stopFallback(): void {
  if (fallbackProcessor) {
    fallbackProcessor.disconnect();
    fallbackProcessor = null;
  }
}
