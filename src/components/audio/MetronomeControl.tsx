'use client';

import { useState, useCallback } from 'react';
import { useTranslations } from 'next-intl';

interface Props {
  bpm: number;
  onBpmChange: (bpm: number) => void;
  running: boolean;
  onToggle: () => void;
}

export default function MetronomeControl({ bpm, onBpmChange, running, onToggle }: Props) {
  const t = useTranslations('metronome');
  const [inputValue, setInputValue] = useState(String(bpm));

  const handleSliderChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = Number(e.target.value);
      setInputValue(String(v));
      onBpmChange(v);
    },
    [onBpmChange]
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setInputValue(e.target.value);
      const v = Number(e.target.value);
      if (v >= 40 && v <= 240) {
        onBpmChange(v);
      }
    },
    [onBpmChange]
  );

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-4">
        <span className="text-sm text-zinc-400 w-10">{t('bpm')}</span>
        <input
          type="range"
          min={40}
          max={240}
          step={1}
          value={bpm}
          onChange={handleSliderChange}
          className="w-48 accent-emerald-500"
        />
        <input
          type="number"
          min={40}
          max={240}
          value={inputValue}
          onChange={handleInputChange}
          className="w-16 rounded bg-zinc-800 px-2 py-1 text-center text-sm font-mono text-white border border-zinc-700"
        />
      </div>

      <button
        onClick={onToggle}
        className={`rounded-full px-6 py-2 text-sm font-semibold transition-colors ${
          running
            ? 'bg-red-600 hover:bg-red-700 text-white'
            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
        }`}
      >
        {running ? '⏹' : '▶'}
      </button>
    </div>
  );
}
