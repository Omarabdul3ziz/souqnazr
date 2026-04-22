'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { t, type Locale } from '@/lib/locale';

export function AddToCartButton({
  productId,
  locale,
  disabled,
}: {
  productId: string;
  locale: Locale;
  disabled: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  const handleClick = (): void => {
    setErr(null);
    startTransition(async () => {
      const res = await fetch(`/${locale}/api/cart/items`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ productId, quantity: 1 }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        setErr(body?.message ?? 'error');
        return;
      }
      router.push(`/${locale}/cart`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={disabled || pending}
        onClick={handleClick}
        className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
      >
        {disabled ? t(locale, 'product.outOfStock') : t(locale, 'product.addToCart')}
      </button>
      {err ? <div className="text-sm text-red-600">{err}</div> : null}
    </div>
  );
}
