import { getAudioContext } from './AudioEngine';

export interface MicCaptureResult {
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  analyser: AnalyserNode;
}

let currentCapture: MicCaptureResult | null = null;

export async function startMicCapture(deviceId?: string): Promise<MicCaptureResult> {
  // Stop existing capture
  stopMicCapture();

  const constraints: MediaStreamConstraints = {
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    },
  };

  const stream = await navigator.mediaDevices.getUserMedia(constraints);
  const ctx = getAudioContext();
  const source = ctx.createMediaStreamSource(stream);

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 4096; // ~93ms window at 44.1kHz, good for bass
  analyser.smoothingTimeConstant = 0;

  source.connect(analyser);

  currentCapture = { stream, source, analyser };
  return currentCapture;
}

export function stopMicCapture(): void {
  if (currentCapture) {
    currentCapture.stream.getTracks().forEach((track) => track.stop());
    currentCapture.source.disconnect();
    currentCapture = null;
  }
}

export function getCurrentCapture(): MicCaptureResult | null {
  return currentCapture;
}

export async function getAudioInputDevices(): Promise<MediaDeviceInfo[]> {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((d) => d.kind === 'audioinput');
}
