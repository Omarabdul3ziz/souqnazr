'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/locale';

const GOVERNORATES = ['Cairo', 'Giza', 'Alexandria', 'default'];

export function CheckoutForm({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [method, setMethod] = useState<'cod' | 'online'>('cod');
  const [governorate, setGov] = useState('Cairo');

  const submit = (): void => {
    setErr(null);
    startTransition(async () => {
      const res = await fetch(`/${locale}/api/checkout`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ paymentMethod: method, shippingAddress: { governorate } }),
      });
      const body = (await res.json().catch(() => null)) as {
        orderId?: string;
        message?: string;
        paymentIntentId?: string;
      } | null;
      if (!res.ok || !body?.orderId) {
        setErr(body?.message ?? 'error');
        return;
      }
      // For online stub, finalize the payment immediately so we can land on
      // the confirmation page. Real providers would redirect/confirm on the client.
      if (method === 'online' && body.paymentIntentId) {
        await fetch(`/${locale}/api/payments/stub-confirm`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ intentId: body.paymentIntentId }),
        });
      }
      router.push(`/${locale}/checkout/success?orderId=${body.orderId}`);
      router.refresh();
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4"
    >
      <label className="block text-sm">
        <div className="mb-1 text-slate-700">{t(locale, 'checkout.governorate')}</div>
        <select
          value={governorate}
          onChange={(e) => setGov(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
        >
          {GOVERNORATES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="space-y-2 text-sm">
        <legend className="mb-1 text-slate-700">{t(locale, 'checkout.paymentMethod')}</legend>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="paymentMethod"
            value="cod"
            checked={method === 'cod'}
            onChange={() => setMethod('cod')}
          />
          <span>{t(locale, 'checkout.cod')}</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="paymentMethod"
            value="online"
            checked={method === 'online'}
            onChange={() => setMethod('online')}
          />
          <span>{t(locale, 'checkout.online')}</span>
        </label>
      </fieldset>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
      >
        {t(locale, 'checkout.place')}
      </button>
      {err ? <div className="text-sm text-red-600">{err}</div> : null}
    </form>
  );
}
