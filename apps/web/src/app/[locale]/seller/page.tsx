import Link from 'next/link';
import { redirect } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import type { Locale } from '@/lib/locale';
import { formatEGP, isLocale, t } from '@/lib/locale';
import type { Paginated, ProductJson, SubscriptionTier } from '@/lib/types';
import { SubscribeForm } from '@/components/SubscribeForm';

interface MeResponse {
  kind: 'user' | 'guest';
  userId?: string;
  role?: string;
}

export default async function SellerDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = (isLocale(raw) ? raw : 'ar') as Locale;
  const me = await apiFetch<MeResponse>(`/auth/me`, { locale });
  if (!me.ok || me.data?.kind !== 'user' || me.data.role !== 'seller') {
    redirect(`/${locale}/auth/login`);
  }
  const sellerId = me.data.userId!;
  const [productsRes, tiersRes] = await Promise.all([
    apiFetch<Paginated<ProductJson>>(`/stores/${sellerId}/products?limit=50`, { locale }),
    apiFetch<{ items: SubscriptionTier[] }>(`/subscription-tiers`, { locale }),
  ]);
  const products = productsRes.ok && productsRes.data ? productsRes.data.items : [];
  const tiers = tiersRes.ok && tiersRes.data ? tiersRes.data.items : [];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">{t(locale, 'seller.dashboard')}</h1>

      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-lg font-semibold">{t(locale, 'seller.subscription')}</h2>
        <SubscribeForm locale={locale} tiers={tiers} />
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{t(locale, 'seller.myProducts')}</h2>
          <Link
            href={`/${locale}/seller/products/new`}
            className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
          >
            {t(locale, 'seller.createProduct')}
          </Link>
        </div>
        {products.length === 0 ? (
          <p className="text-sm text-slate-500">{t(locale, 'seller.noProducts')}</p>
        ) : (
          <ul className="space-y-2">
            {products.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3 text-sm"
              >
                <div>
                  <div className="font-medium">{p.name[locale] ?? p.name.ar}</div>
                  <div className="text-xs text-slate-500">
                    {p.frame.brand} · {p.status}
                  </div>
                </div>
                <div className="text-brand-700">{formatEGP(p.priceMinor, locale)}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t(locale, 'seller.myOrders')}</h2>
        <Link
          href={`/${locale}/seller/orders`}
          className="inline-block rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:border-brand-500 hover:text-brand-700"
        >
          {t(locale, 'seller.myOrders')} →
        </Link>
      </section>
    </div>
  );
}
