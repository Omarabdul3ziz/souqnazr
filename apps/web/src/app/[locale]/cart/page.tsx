import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import type { Locale } from '@/lib/locale';
import { formatEGP, isLocale, t } from '@/lib/locale';
import type { CartJson, ProductJson } from '@/lib/types';

async function loadCart(locale: Locale): Promise<CartJson | null> {
  const res = await apiFetch<CartJson>(`/cart`, { locale });
  return res.ok ? res.data : null;
}

async function enrich(cart: CartJson, locale: Locale): Promise<(ProductJson & { qty: number })[]> {
  const results = await Promise.all(
    cart.items.map(async (i) => {
      const res = await apiFetch<ProductJson>(`/products/${i.productId}`, { locale });
      if (!res.ok || !res.data) return null;
      return { ...res.data, qty: i.quantity };
    }),
  );
  return results.filter(Boolean) as (ProductJson & { qty: number })[];
}

export default async function CartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = (isLocale(raw) ? raw : 'ar') as Locale;
  const cart = await loadCart(locale);
  if (!cart || !cart.items || cart.items.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">{t(locale, 'cart.title')}</h1>
        <p className="text-slate-500">{t(locale, 'cart.empty')}</p>
        <Link
          href={`/${locale}/products`}
          className="inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          {t(locale, 'home.browse')}
        </Link>
      </div>
    );
  }
  const products = await enrich(cart, locale);
  const subtotal = products.reduce((acc, p) => acc + p.priceMinor * p.qty, 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{t(locale, 'cart.title')}</h1>
      <ul className="space-y-3">
        {products.map((p) => (
          <li
            key={p.id}
            className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="h-16 w-16 rounded-lg bg-slate-100" />
            <div className="flex-1">
              <div className="font-medium">{p.name[locale] ?? p.name.ar}</div>
              <div className="text-sm text-slate-500">{p.frame.brand}</div>
              <div className="text-sm">
                {t(locale, 'cart.quantity')}: {p.qty}
              </div>
            </div>
            <div className="text-sm font-medium text-brand-700">
              {formatEGP(p.priceMinor * p.qty, locale)}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
        <div className="text-sm text-slate-500">{t(locale, 'cart.subtotal')}</div>
        <div className="text-lg font-semibold">{formatEGP(subtotal, locale)}</div>
      </div>
      <Link
        href={`/${locale}/checkout`}
        className="inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
      >
        {t(locale, 'cart.checkout')}
      </Link>
    </div>
  );
}
