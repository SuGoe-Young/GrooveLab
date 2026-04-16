'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import MicPermissionGate from '@/components/audio/MicPermissionGate';
import PracticeView from '@/components/practice/PracticeView';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import type { MicCaptureResult } from '@/lib/audio/MicCapture';

export default function PracticePage() {
  const t = useTranslations();
  const [capture, setCapture] = useState<MicCaptureResult | null>(null);

  return (
    <div className="flex flex-1 flex-col">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
        <Link
          href="/"
          className="text-lg font-bold tracking-tight text-white hover:text-emerald-400"
        >
          🎸 {t('common.appName')}
        </Link>
        <LanguageSwitcher />
      </header>

      {/* Main */}
      <main className="flex flex-1 flex-col items-center justify-center p-4">
        <MicPermissionGate onReady={setCapture}>
          {capture && <PracticeView capture={capture} />}
        </MicPermissionGate>
      </main>
    </div>
  );
}
