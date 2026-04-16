'use client';

import { useState, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { ensureAudioContextRunning } from '@/lib/audio/AudioEngine';
import { startMicCapture, type MicCaptureResult } from '@/lib/audio/MicCapture';
import { useAudioStore } from '@/stores/audioStore';

interface Props {
  onReady: (capture: MicCaptureResult) => void;
  children: React.ReactNode;
}

export default function MicPermissionGate({ onReady, children }: Props) {
  const t = useTranslations('mic');
  const [error, setError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const micActive = useAudioStore((s) => s.micActive);
  const setMicActive = useAudioStore((s) => s.setMicActive);

  const handleAllow = useCallback(async () => {
    setRequesting(true);
    setError(null);
    try {
      await ensureAudioContextRunning();
      const capture = await startMicCapture();
      setMicActive(true);
      onReady(capture);
    } catch (err) {
      const msg = err instanceof DOMException && err.name === 'NotAllowedError'
        ? t('denied')
        : t('error');
      setError(msg);
    } finally {
      setRequesting(false);
    }
  }, [onReady, setMicActive, t]);

  if (micActive) {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col items-center gap-4 p-8">
      {requesting ? (
        <p className="text-zinc-500">{t('requesting')}</p>
      ) : (
        <>
          <button
            onClick={handleAllow}
            className="rounded-full bg-emerald-600 px-8 py-3 text-lg font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            🎤 {t('allow')}
          </button>
          {error && (
            <p className="max-w-md text-center text-red-500">{error}</p>
          )}
        </>
      )}
    </div>
  );
}
