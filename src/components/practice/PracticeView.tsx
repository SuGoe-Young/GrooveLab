'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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
  const [monitoring, setMonitoring] = useState(false);
  const [playbackProgress, setPlaybackProgress] = useState<number | null>(null);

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

  // Animate playback progress indicator (smooth continuous 0→1)
  useEffect(() => {
    if (phase !== 'playing') {
      setPlaybackProgress(null);
      return;
    }

    let rafId: number;
    const tick = () => {
      const grid = beatGridRef.current;
      if (grid.length === 0) { rafId = requestAnimationFrame(tick); return; }

      const now = Tone.getContext().currentTime;
      const firstTime = grid[0].expectedTimeS;
      const lastTime = grid[grid.length - 1].expectedTimeS;
      // Add one beat duration after the last beat so the indicator reaches the end
      const beatDuration = grid.length > 1 ? grid[1].expectedTimeS - grid[0].expectedTimeS : 60 / tempo;
      const totalDuration = lastTime - firstTime + beatDuration;

      const progress = (now - firstTime) / totalDuration;
      setPlaybackProgress(Math.max(0, Math.min(1, progress)));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [phase, tempo]);

  // Check for missed beats periodically during playback
  useEffect(() => {
    if (phase !== 'playing') return;

    const interval = setInterval(() => {
      const ctx = Tone.getContext();
      const now = ctx.currentTime;

      // === DEBUG: 每次 tick 都印出當前狀態 ===
      const grid = beatGridRef.current;
      const matched = matchedBeatsRef.current;
      const unmatchedBeats = grid.filter(b => !matched.has(b.beatIndex));
      if (unmatchedBeats.length > 0) {
        console.log(`[tick] now=${now.toFixed(3)} | matched=${matched.size}/${grid.length} | next unmatched: beat ${unmatchedBeats[0].beatIndex} expected@${unmatchedBeats[0].expectedTimeS.toFixed(3)} (${((now - unmatchedBeats[0].expectedTimeS) * 1000).toFixed(0)}ms ago)`);
      }

      const missed = findMissedBeats(
        grid,
        matched,
        now
      );
      if (missed.length > 0) {
        missed.forEach(m => {
          console.warn(`[MISSED] beat ${m.beatIndex} — expected@${m.expectedTimeMs.toFixed(0)}ms, now=${(now * 1000).toFixed(0)}ms, no onset within 250ms window`);
        });
        addResults(missed);
      }

      // Check if exercise is complete
      if (matched.size >= totalBeats && totalBeats > 0) {
        console.log(`[done] all ${totalBeats} beats resolved`);
        handleStop();
      }
    }, 200);

    return () => clearInterval(interval);
  }, [phase, totalBeats, addResults]);

  const handleOnset = useCallback(
    (onsetTimeS: number, amplitude: number) => {
      const pitch = useAudioStore.getState().currentPitch;

      const onset: OnsetEvent = {
        timeS: onsetTimeS,
        detectedNote: pitch?.note ?? null,
      };

      // === DEBUG: 印出 onset 和最近的 beat 距離 ===
      const grid = beatGridRef.current;
      const matched = matchedBeatsRef.current;
      let nearestBeat: BeatEvent | null = null;
      let nearestDist = Infinity;
      for (const b of grid) {
        if (matched.has(b.beatIndex)) continue;
        const dist = Math.abs(onsetTimeS - b.expectedTimeS);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestBeat = b;
        }
      }

      console.log(
        `%c[ONSET] t=${onsetTimeS.toFixed(3)} amp=${amplitude.toFixed(4)}` +
        (nearestBeat
          ? ` | nearest unmatched: beat ${nearestBeat.beatIndex} expected@${nearestBeat.expectedTimeS.toFixed(3)} diff=${((onsetTimeS - nearestBeat.expectedTimeS) * 1000).toFixed(0)}ms`
          : ' | no unmatched beats left'),
        'color: cyan; font-weight: bold'
      );

      const result = matchOnset(onset, grid, matched);
      if (result) {
        console.log(
          `%c[MATCH] beat ${result.beatIndex} → ${result.rating} (${result.deviationMs}ms)`,
          result.rating === 'perfect' ? 'color: lime' :
          result.rating === 'good' ? 'color: yellow' :
          'color: orange'
        );
        addResult(result);
      } else {
        console.log('%c[NO MATCH] onset outside 250ms window of any beat', 'color: red');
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
          console.log(`[count-in] ${countInCount}/${countInBeats} time=${time.toFixed(3)}`);
          if (countInCount === countInBeats) {
            const startTime = time + (60 / tempo);
            console.log(`[start] beat grid starts at time=${startTime.toFixed(3)}`);
            setStartTime(startTime);
            beatGridRef.current = buildBeatGrid(sheet, startTime, tempo);
            // Log the beat grid
            beatGridRef.current.forEach(b => {
              console.log(`[beat ${b.beatIndex}] expected at t=${b.expectedTimeS.toFixed(3)} note=${b.expectedNote ? b.expectedNote.pitch + b.expectedNote.octave : 'rest'}`);
            });
            setPhase('playing');
            startOnsetDetection(capture.source, handleOnset);
          }
        } else {
          // Log each metronome beat during playback
          const gridBeat = beatGridRef.current[beatIndex - countInBeats];
          if (gridBeat) {
            console.log(`[metro beat ${beatIndex - countInBeats}] time=${time.toFixed(3)} expected=${gridBeat.expectedTimeS.toFixed(3)} diff=${((time - gridBeat.expectedTimeS) * 1000).toFixed(0)}ms`);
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
      <TimingTimeline results={results} totalBeats={totalBeats} playbackProgress={playbackProgress} />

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

