'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { t, type Locale } from '@/lib/locale';

export function MeActions({ locale, currentLocale }: { locale: Locale; currentLocale: Locale }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Locale>(currentLocale);

  const saveLocale = (): void => {
    startTransition(async () => {
      await fetch(`/${locale}/api/me/locale`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ locale: selected }),
      });
      router.replace(`/${selected}/me`);
      router.refresh();
    });
  };

  const signOut = (): void => {
    startTransition(async () => {
      await fetch(`/${locale}/api/auth/logout`, { method: 'POST' });
      router.push(`/${locale}`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 text-sm text-slate-700">{t(locale, 'me.locale')}</div>
        <div className="flex items-center gap-2">
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value as Locale)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
          <button
            type="button"
            onClick={saveLocale}
            disabled={pending}
            className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {t(locale, 'me.save')}
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={signOut}
        disabled={pending}
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:border-red-400 hover:text-red-600"
      >
        {t(locale, 'nav.signOut')}
      </button>
    </div>
  );
}
