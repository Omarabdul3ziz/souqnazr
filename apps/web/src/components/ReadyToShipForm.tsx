'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { t, type Locale } from '@/lib/locale';

export function ReadyToShipForm({ locale, orderId }: { locale: Locale; orderId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [address, setAddress] = useState({
    governorate: 'Cairo',
    street: '',
    name: '',
    phone: '',
  });

  const submit = (): void => {
    setMsg(null);
    startTransition(async () => {
      const res = await fetch(`/${locale}/api/seller/orders/${orderId}/ready-to-ship`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ address }),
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

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:border-brand-500 hover:text-brand-700"
      >
        {t(locale, 'seller.readyToShip')}
      </button>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-2 text-xs"
    >
      <div className="grid gap-2 md:grid-cols-2">
        <label>
          <span className="text-slate-700">{t(locale, 'seller.governorate')}</span>
          <input
            className="w-full rounded border border-slate-300 px-2 py-1"
            value={address.governorate}
            onChange={(e) => setAddress((a) => ({ ...a, governorate: e.target.value }))}
          />
        </label>
        <label>
          <span className="text-slate-700">{t(locale, 'seller.street')}</span>
          <input
            className="w-full rounded border border-slate-300 px-2 py-1"
            required
            value={address.street}
            onChange={(e) => setAddress((a) => ({ ...a, street: e.target.value }))}
          />
        </label>
        <label>
          <span className="text-slate-700">{t(locale, 'seller.buyerName')}</span>
          <input
            className="w-full rounded border border-slate-300 px-2 py-1"
            required
            value={address.name}
            onChange={(e) => setAddress((a) => ({ ...a, name: e.target.value }))}
          />
        </label>
        <label>
          <span className="text-slate-700">{t(locale, 'seller.phone')}</span>
          <input
            className="w-full rounded border border-slate-300 px-2 py-1"
            required
            value={address.phone}
            onChange={(e) => setAddress((a) => ({ ...a, phone: e.target.value }))}
          />
        </label>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-brand-600 px-2 py-1 font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {t(locale, 'seller.shipAction')}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg border border-slate-300 px-2 py-1 text-slate-700"
        >
          ×
        </button>
        {msg ? <span className="text-slate-500">{msg}</span> : null}
      </div>
    </form>
  );
}
