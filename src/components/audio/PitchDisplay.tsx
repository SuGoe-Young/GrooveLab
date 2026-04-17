'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useAudioStore } from '@/stores/audioStore';
import { createPitchDetector } from '@/lib/audio/PitchDetector';
import { noteToString } from '@/lib/music/NoteUtils';
import type { MicCaptureResult } from '@/lib/audio/MicCapture';

interface Props {
  capture: MicCaptureResult;
}

export default function PitchDisplay({ capture }: Props) {
  const t = useTranslations('tuner');
  const currentPitch = useAudioStore((s) => s.currentPitch);
  const setCurrentPitch = useAudioStore((s) => s.setCurrentPitch);
  const rafRef = useRef<number>(0);
  const [rawLevel, setRawLevel] = useState(0);

  useEffect(() => {
    const detect = createPitchDetector(capture.analyser);
    const buffer = new Float32Array(capture.analyser.fftSize);

    function loop() {
      // Read raw audio level for the meter
      capture.analyser.getFloatTimeDomainData(buffer);
      let max = 0;
      for (let i = 0; i < buffer.length; i++) {
        const abs = Math.abs(buffer[i]);
        if (abs > max) max = abs;
      }
      setRawLevel(max);

      const result = detect();
      if (result) {
        console.log(`[pitch] ${result.note.pitch}${result.note.octave} ${result.frequency.toFixed(1)}Hz clarity=${result.clarity.toFixed(2)} level=${max.toFixed(3)}`);
      }
      setCurrentPitch(result);
      rafRef.current = requestAnimationFrame(loop);
    }
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [capture, setCurrentPitch]);

  const centsColor = currentPitch
    ? Math.abs(currentPitch.cents) <= 10
      ? 'text-emerald-400'
      : Math.abs(currentPitch.cents) <= 25
        ? 'text-yellow-400'
        : 'text-red-400'
    : 'text-zinc-600';

  const levelPercent = Math.min(rawLevel / 0.3 * 100, 100);
  const levelColor = rawLevel > 0.01 ? 'bg-emerald-400' : rawLevel > 0.003 ? 'bg-yellow-400' : 'bg-zinc-600';

  return (
    <div className="flex flex-col items-center gap-1">
      {/* Raw audio level meter — debug */}
      <div className="w-48 flex items-center gap-2">
        <span className="text-[10px] text-zinc-500 w-6">MIC</span>
        <div className="flex-1 h-3 rounded-full bg-zinc-800 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-75 ${levelColor}`}
            style={{ width: `${levelPercent}%` }}
          />
        </div>
        <span className="text-[10px] text-zinc-500 font-mono w-10 text-right">
          {rawLevel.toFixed(3)}
        </span>
      </div>

      <div className="text-5xl font-bold tracking-tight">
        {currentPitch ? noteToString(currentPitch.note) : '--'}
      </div>

      {/* Cents meter */}
      <div className="flex items-center gap-3">
        <div className="h-2 w-24 rounded-full bg-zinc-800 overflow-hidden relative">
          <div
            className={`absolute top-0 h-full w-1 rounded-full transition-all duration-75 ${
              currentPitch ? 'bg-emerald-400' : 'bg-zinc-600'
            }`}
            style={{
              left: `${50 + (currentPitch ? currentPitch.cents / 2 : 0)}%`,
            }}
          />
          {/* Center marker */}
          <div className="absolute top-0 left-1/2 h-full w-px bg-zinc-500" />
        </div>
      </div>

      <div className={`text-sm font-mono ${centsColor}`}>
        {currentPitch
          ? `${currentPitch.cents > 0 ? '+' : ''}${currentPitch.cents} ${t('cents')}`
          : t('noSignal')}
      </div>

      {currentPitch && (
        <div className="text-xs text-zinc-500 font-mono">
          {currentPitch.frequency.toFixed(1)} Hz
        </div>
      )}
    </div>
  );
}
