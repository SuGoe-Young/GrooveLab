import { useTranslations } from 'next-intl';
import Link from 'next/link';
import LanguageSwitcher from '@/components/LanguageSwitcher';

export default function Home() {
  const t = useTranslations();

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 px-4">
      {/* Language switcher */}
      <div className="absolute top-4 right-4">
        <LanguageSwitcher />
      </div>

      {/* Logo / Title */}
      <div className="text-center">
        <h1 className="text-5xl font-bold tracking-tight">
          🎸 {t('home.title')}
        </h1>
        <p className="mt-3 text-lg text-zinc-400">
          {t('home.subtitle')}
        </p>
      </div>

      {/* Main actions */}
      <div className="flex flex-col gap-4 sm:flex-row">
        <Link
          href="/practice"
          className="flex h-14 items-center justify-center rounded-full bg-emerald-600 px-8 text-lg font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          {t('home.startPractice')}
        </Link>
      </div>

      {/* Info */}
      <div className="mt-8 max-w-md text-center text-sm text-zinc-600">
        <p>
          Connect your bass via audio interface or use the built-in microphone.
          Works best with Chrome or Firefox.
        </p>
      </div>
    </div>
  );
}
