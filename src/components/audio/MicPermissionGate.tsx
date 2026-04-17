'use client';

import { useState, useCallback, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { ensureAudioContextRunning } from '@/lib/audio/AudioEngine';
import {
  startMicCapture,
  getAudioInputDevices,
  type MicCaptureResult,
} from '@/lib/audio/MicCapture';
import { useAudioStore } from '@/stores/audioStore';

interface Props {
  onReady: (capture: MicCaptureResult) => void;
  children: React.ReactNode;
}

export default function MicPermissionGate({ onReady, children }: Props) {
  const t = useTranslations('mic');
  const [error, setError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const micActive = useAudioStore((s) => s.micActive);
  const setMicActive = useAudioStore((s) => s.setMicActive);

  // After permission is granted, enumerate available audio input devices
  const refreshDevices = useCallback(async () => {
    const list = await getAudioInputDevices();
    setDevices(list);
    // Auto-select first device if none selected
    if (!selectedDeviceId && list.length > 0) {
      setSelectedDeviceId(list[0].deviceId);
    }
  }, [selectedDeviceId]);

  const handleAllow = useCallback(async () => {
    setRequesting(true);
    setError(null);
    try {
      await ensureAudioContextRunning();
      const capture = await startMicCapture(selectedDeviceId || undefined);
      setMicActive(true);
      // Enumerate devices after permission granted (labels become available)
      await refreshDevices();
      onReady(capture);
    } catch (err) {
      const msg = err instanceof DOMException && err.name === 'NotAllowedError'
        ? t('denied')
        : t('error');
      setError(msg);
    } finally {
      setRequesting(false);
    }
  }, [onReady, setMicActive, t, selectedDeviceId, refreshDevices]);

  // Try to enumerate devices on mount (labels may be empty until permission granted)
  useEffect(() => {
    getAudioInputDevices().then((list) => {
      setDevices(list);
      if (list.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(list[0].deviceId);
      }
    });
  }, []);

  // Allow switching device after mic is already active
  const handleDeviceChange = useCallback(
    async (deviceId: string) => {
      setSelectedDeviceId(deviceId);
      if (micActive) {
        try {
          await ensureAudioContextRunning();
          const capture = await startMicCapture(deviceId);
          onReady(capture);
        } catch {
          // keep current device on failure
        }
      }
    },
    [micActive, onReady],
  );

  if (micActive) {
    return (
      <>
        {/* Device selector stays visible when active so user can switch */}
        {devices.length > 1 && (
          <div className="w-full max-w-2xl mx-auto mb-2">
            <select
              value={selectedDeviceId}
              onChange={(e) => handleDeviceChange(e.target.value)}
              className="w-full rounded-lg bg-zinc-800 border border-zinc-700 px-4 py-2 text-sm text-white"
            >
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Input ${d.deviceId.slice(0, 8)}`}
                </option>
              ))}
            </select>
          </div>
        )}
        {children}
      </>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 p-8">
      {requesting ? (
        <p className="text-zinc-500">{t('requesting')}</p>
      ) : (
        <>
          {/* Show device selector before granting permission (labels may be blank) */}
          {devices.length > 1 && (
            <div className="w-full max-w-sm">
              <label className="block text-sm text-zinc-400 mb-1">
                {t('selectDevice')}
              </label>
              <select
                value={selectedDeviceId}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
                className="w-full rounded-lg bg-zinc-800 border border-zinc-700 px-4 py-2 text-sm text-white"
              >
                {devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Input ${d.deviceId.slice(0, 8)}`}
                  </option>
                ))}
              </select>
            </div>
          )}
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
