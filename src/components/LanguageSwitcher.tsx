'use client';

import { useLocale } from 'next-intl';
import { useCallback, useTransition } from 'react';
import { useRouter } from 'next/navigation';

export default function LanguageSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const toggleLocale = useCallback(() => {
    const next = locale === 'zh' ? 'en' : 'zh';
    document.cookie = `locale=${next};path=/;max-age=31536000`;
    startTransition(() => {
      router.refresh();
    });
  }, [locale, router]);

  return (
    <button
      onClick={toggleLocale}
      disabled={isPending}
      className="rounded-full border border-zinc-700 px-3 py-1 text-xs font-medium text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white disabled:opacity-50"
    >
      {locale === 'zh' ? 'EN' : '中文'}
    </button>
  );
}
