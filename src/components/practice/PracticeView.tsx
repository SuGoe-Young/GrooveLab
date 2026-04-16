'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import * as Tone from 'tone';
import type { MicCaptureResult } from '@/lib/audio/MicCapture';
import { createPitchDetector } from '@/lib/audio/PitchDetector';
import { startOnsetDetection, stopOnsetDetection } from '@/lib/audio/OnsetDetector';
import { startMetronome, stopMetronome } from '@/lib/audio/Metronome';
import {
  buildBeatGrid,
  matchOnset,
  findMissedBeats,
  type BeatEvent,
  type OnsetEvent,
} from '@/lib/audio/TimingAnalyzer';
import { useSessionStore } from '@/stores/sessionStore';
import { useAnalysisStore } from '@/stores/analysisStore';
import { useAudioStore } from '@/stores/audioStore';
import { exercises } from '@/lib/music/BuiltInExercises';
import { durationToBeats } from '@/lib/music/types';
import MetronomeControl from '@/components/audio/MetronomeControl';
import PitchDisplay from '@/components/audio/PitchDisplay';
import TimingTimeline from './TimingTimeline';

interface Props {
  capture: MicCaptureResult;
}

export default function PracticeView({ capture }: Props) {
  const t = useTranslations();
  const locale = useLocale() as string;

  const { sheet, tempo, phase, setSheet, setTempo, setPhase, setStartTime } = useSessionStore();
  const { results, addResult, addResults, reset: resetAnalysis } = useAnalysisStore();
  const currentPitch = useAudioStore((s) => s.currentPitch);

  const beatGridRef = useRef<BeatEvent[]>([]);
  const matchedBeatsRef = useRef<Set<number>>(new Set());
  const pitchDetectRef = useRef<ReturnType<typeof createPitchDetector> | null>(null);
  const missedCheckRef = useRef<number>(0);

  // Initialize pitch detector
  useEffect(() => {
    pitchDetectRef.current = createPitchDetector(capture.analyser);
  }, [capture]);

  // Select default exercise if none selected
  useEffect(() => {
    if (!sheet) {
      setSheet(exercises[0]);
    }
  }, [sheet, setSheet]);

  // Count total beats in sheet
  const totalBeats = sheet
    ? sheet.measures.reduce((sum, m) => sum + m.beats.length, 0)
    : 0;

  // Check for missed beats periodically during playback
  useEffect(() => {
    if (phase !== 'playing') return;

    const interval = setInterval(() => {
      const ctx = Tone.getContext();
      const missed = findMissedBeats(
        beatGridRef.current,
        matchedBeatsRef.current,
        ctx.currentTime
      );
      if (missed.length > 0) {
        addResults(missed);
      }

      // Check if exercise is complete
      if (matchedBeatsRef.current.size >= totalBeats && totalBeats > 0) {
        handleStop();
      }
    }, 200);

    return () => clearInterval(interval);
  }, [phase, totalBeats, addResults]);

  const handleOnset = useCallback(
    (onsetTimeS: number) => {
      // Get current pitch at onset time
      const pitchResult = pitchDetectRef.current?.();

      const onset: OnsetEvent = {
        timeS: onsetTimeS,
        detectedNote: pitchResult?.note ?? null,
      };

      const result = matchOnset(onset, beatGridRef.current, matchedBeatsRef.current);
      if (result) {
        addResult(result);
      }
    },
    [addResult]
  );

  const handleStart = useCallback(async () => {
    if (!sheet) return;

    await Tone.start();
    resetAnalysis();
    matchedBeatsRef.current = new Set();

    setPhase('count-in');

    // Count-in: 4 beats before starting
    const countInBeats = sheet.timeSignature[0];
    let countInCount = 0;

    startMetronome(tempo, {
      onBeat: (beatIndex, time) => {
        if (countInCount < countInBeats) {
          countInCount++;
          if (countInCount === countInBeats) {
            // Count-in done, start tracking
            const startTime = time + (60 / tempo); // Next beat is beat 0
            setStartTime(startTime);
            beatGridRef.current = buildBeatGrid(sheet, startTime);
            setPhase('playing');

            // Start onset detection
            startOnsetDetection(capture.source, handleOnset);
          }
        }
      },
    }, sheet.timeSignature[0]);
  }, [sheet, tempo, capture, handleOnset, resetAnalysis, setPhase, setStartTime]);

  const handleStop = useCallback(() => {
    stopMetronome();
    stopOnsetDetection();
    setPhase(results.length > 0 ? 'finished' : 'idle');
  }, [setPhase, results.length]);

  const handleToggle = useCallback(() => {
    if (phase === 'idle' || phase === 'finished') {
      handleStart();
    } else {
      handleStop();
    }
  }, [phase, handleStart, handleStop]);

  const handleExerciseChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const ex = exercises.find((ex) => ex.id === e.target.value);
      if (ex) {
        if (phase !== 'idle') handleStop();
        resetAnalysis();
        setSheet(ex);
      }
    },
    [phase, handleStop, resetAnalysis, setSheet]
  );

  const exerciseTitle = (ex: typeof exercises[0]) =>
    locale === 'zh' && ex.titleZh ? ex.titleZh : ex.title;

  const exerciseDesc = sheet?.metadata
    ? locale === 'zh' && sheet.metadata.descriptionZh
      ? sheet.metadata.descriptionZh
      : sheet.metadata.description
    : null;

  return (
    <div className="flex flex-col items-center gap-6 w-full max-w-2xl mx-auto">
      {/* Exercise selector */}
      <div className="w-full">
        <select
          value={sheet?.id ?? ''}
          onChange={handleExerciseChange}
          className="w-full rounded-lg bg-zinc-800 border border-zinc-700 px-4 py-2 text-white"
        >
          {exercises.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {exerciseTitle(ex)}
            </option>
          ))}
        </select>
        {exerciseDesc && (
          <p className="mt-1 text-sm text-zinc-500">{exerciseDesc}</p>
        )}
      </div>

      {/* Pitch display */}
      <PitchDisplay capture={capture} />

      {/* Metronome control */}
      <MetronomeControl
        bpm={tempo}
        onBpmChange={setTempo}
        running={phase === 'playing' || phase === 'count-in'}
        onToggle={handleToggle}
      />

      {/* Phase indicator */}
      {phase === 'count-in' && (
        <div className="text-2xl font-bold text-yellow-400 animate-pulse">
          {t('practice.countIn')}...
        </div>
      )}

      {phase === 'idle' && (
        <p className="text-zinc-500 text-sm">{t('practice.ready')}</p>
      )}

      {/* Timeline */}
      <TimingTimeline results={results} totalBeats={totalBeats} />

      {/* Finished state */}
      {phase === 'finished' && results.length > 0 && (
        <button
          onClick={() => {
            resetAnalysis();
            setPhase('idle');
          }}
          className="rounded-full bg-zinc-700 px-6 py-2 text-sm font-semibold text-white hover:bg-zinc-600"
        >
          {t('common.reset')}
        </button>
      )}
    </div>
  );
}

