/**
 * Singleton AudioContext manager.
 * Handles creation, resumption (after user gesture), and cleanup.
 */
let audioContext: AudioContext | null = null;

export function getAudioContext(): AudioContext {
  if (!audioContext) {
    audioContext = new AudioContext({ sampleRate: 44100 });
  }
  return audioContext;
}

export async function ensureAudioContextRunning(): Promise<AudioContext> {
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
  return ctx;
}

export function getAudioContextTime(): number {
  return getAudioContext().currentTime;
}

export function closeAudioContext(): void {
  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }
}
