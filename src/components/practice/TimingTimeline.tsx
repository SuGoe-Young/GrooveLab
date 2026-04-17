'use client';

import { useTranslations } from 'next-intl';
import type { TimingResult, TimingRating } from '@/lib/music/types';

interface Props {
  results: TimingResult[];
  totalBeats: number;
  playbackProgress?: number | null; // 0 to 1, continuous position on timeline
}

const RATING_COLORS: Record<TimingRating, string> = {
  perfect: 'bg-emerald-400',
  good: 'bg-green-400',
  early: 'bg-yellow-400',
  late: 'bg-orange-400',
  missed: 'bg-red-500',
  wrong_note: 'bg-purple-500',
};

const RATING_LABELS: Record<TimingRating, string> = {
  perfect: 'practice.perfect',
  good: 'practice.good',
  early: 'practice.early',
  late: 'practice.late',
  missed: 'practice.missed',
  wrong_note: 'practice.wrongNote',
};

export default function TimingTimeline({ results, totalBeats, playbackProgress }: Props) {
  const t = useTranslations();

  if (totalBeats === 0) return null;

  return (
    <div className="w-full space-y-3">
      {/* Timeline bar */}
      <div className="relative h-12 w-full rounded-lg bg-zinc-800 overflow-hidden">
        {/* Beat grid lines */}
        {Array.from({ length: totalBeats }, (_, i) => (
          <div
            key={`grid-${i}`}
            className="absolute top-0 h-full w-px bg-zinc-700"
            style={{ left: `${(i / totalBeats) * 100}%` }}
          />
        ))}

        {/* Playback position indicator — smooth continuous glow */}
        {playbackProgress != null && (
          <div
            className="absolute top-0 h-full w-1 rounded-full bg-white shadow-[0_0_10px_4px_rgba(255,255,255,0.5)]"
            style={{ left: `${Math.min(playbackProgress * 100, 100)}%` }}
          />
        )}

        {/* Result dots */}
        {results.map((r) => {
          const x = (r.beatIndex / totalBeats) * 100;
          // Offset dot slightly based on deviation for visual feedback
          const deviationOffset = r.deviationMs
            ? Math.max(-3, Math.min(3, r.deviationMs / 30))
            : 0;

          return (
            <div
              key={r.beatIndex}
              className={`absolute top-1/2 -translate-y-1/2 h-6 w-6 rounded-full ${RATING_COLORS[r.rating]} flex items-center justify-center text-[10px] font-bold text-black`}
              style={{ left: `calc(${x}% + ${deviationOffset}%)` }}
              title={`${r.rating}: ${r.deviationMs !== null ? `${r.deviationMs}ms` : 'missed'}`}
            >
              {r.deviationMs !== null ? Math.abs(r.deviationMs) : '?'}
            </div>
          );
        })}
      </div>

      {/* Latest result detail */}
      {results.length > 0 && (
        <LatestResultBadge result={results[results.length - 1]} />
      )}

      {/* Stats summary */}
      {results.length > 1 && <StatsSummary results={results} />}
    </div>
  );
}

function LatestResultBadge({ result }: { result: TimingResult }) {
  const t = useTranslations();

  return (
    <div className="flex items-center justify-center gap-3">
      <span
        className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold text-black ${RATING_COLORS[result.rating]}`}
      >
        {t(RATING_LABELS[result.rating])}
      </span>
      {result.deviationMs !== null && (
        <span className="font-mono text-sm text-zinc-400">
          {result.deviationMs > 0 ? '+' : ''}
          {result.deviationMs} {t('practice.ms')}
        </span>
      )}
    </div>
  );
}

function StatsSummary({ results }: { results: TimingResult[] }) {
  const withDeviation = results.filter((r) => r.deviationMs !== null);
  if (withDeviation.length === 0) return null;

  const avgDeviation =
    withDeviation.reduce((sum, r) => sum + r.deviationMs!, 0) / withDeviation.length;
  const absAvg =
    withDeviation.reduce((sum, r) => sum + Math.abs(r.deviationMs!), 0) / withDeviation.length;

  const counts: Record<string, number> = {};
  for (const r of results) {
    counts[r.rating] = (counts[r.rating] || 0) + 1;
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-zinc-400 font-mono">
      <span>
        avg: {avgDeviation > 0 ? '+' : ''}{avgDeviation.toFixed(0)}ms
      </span>
      <span>|avg|: {absAvg.toFixed(0)}ms</span>
      {Object.entries(counts).map(([rating, count]) => (
        <span key={rating}>
          {rating}: {count}
        </span>
      ))}
    </div>
  );
}
