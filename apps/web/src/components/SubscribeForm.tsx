'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { formatEGP, t, type Locale } from '@/lib/locale';
import type { SubscriptionTier } from '@/lib/types';

export function SubscribeForm({ locale, tiers }: { locale: Locale; tiers: SubscriptionTier[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<string>(tiers[0]?.id ?? '');
  const [msg, setMsg] = useState<string | null>(null);

  const submit = (): void => {
    setMsg(null);
    startTransition(async () => {
      const res = await fetch(`/${locale}/api/seller/subscription`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tierId: selected }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        setMsg(body?.message ?? 'error');
        return;
      }
      setMsg('✓');
      router.refresh();
    });
  };

  if (tiers.length === 0) return <p className="text-sm text-slate-500">—</p>;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-3"
    >
      <div className="grid gap-2 md:grid-cols-3">
        {tiers.map((ti) => (
          <label
            key={ti.id}
            className={`flex cursor-pointer flex-col gap-1 rounded-lg border p-3 text-sm ${
              selected === ti.id ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white'
            }`}
          >
            <input
              type="radio"
              name="tier"
              value={ti.id}
              checked={selected === ti.id}
              onChange={() => setSelected(ti.id)}
              className="sr-only"
            />
            <div className="font-medium">{ti.name}</div>
            <div className="text-brand-700">{formatEGP(ti.priceMinor, locale)}</div>
            <div className="text-xs text-slate-500">
              {ti.limits.maxActiveProducts === null ? '∞' : `≤ ${ti.limits.maxActiveProducts}`}{' '}
              products
            </div>
          </label>
        ))}
      </div>
      <button
        type="submit"
        disabled={pending || !selected}
        className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
      >
        {t(locale, 'seller.activate')}
      </button>
      {msg ? <div className="text-sm text-brand-700">{msg}</div> : null}
    </form>
  );
}
