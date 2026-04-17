/**
 * Singleton AudioContext manager.
 * Handles creation, resumption (after user gesture), and cleanup.
 */
import * as Tone from 'tone';

let audioContext: AudioContext | null = null;

export function getAudioContext(): AudioContext {
if (!audioContext) {
    audioContext = new AudioContext({ sampleRate: 44100 });
    // 💡 關鍵修正：將 Tone.js 的底層 context 綁定為我們自己的 AudioContext
    // 這樣 Tone.js 的時間和 OnsetDetector 抓到的原生時間就會完美對齊！
    Tone.setContext(audioContext); 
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
