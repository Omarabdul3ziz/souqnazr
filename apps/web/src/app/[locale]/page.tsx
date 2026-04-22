import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import type { Locale } from '@/lib/locale';
import { isLocale, t } from '@/lib/locale';
import type { Paginated, ProductJson } from '@/lib/types';
import { ProductGrid } from '@/components/ProductGrid';

async function loadFeatured(locale: Locale): Promise<ProductJson[]> {
  const res = await apiFetch<Paginated<ProductJson>>(`/products?limit=6`, { locale });
  return res.ok && res.data ? res.data.items : [];
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = (isLocale(raw) ? raw : 'ar') as Locale;
  const featured = await loadFeatured(locale);
  return (
    <div className="space-y-10">
      <section className="rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 p-8 text-white shadow-sm">
        <h1 className="text-3xl font-bold">{t(locale, 'home.title')}</h1>
        <p className="mt-2 text-brand-100">{t(locale, 'home.subtitle')}</p>
        <Link
          href={`/${locale}/products`}
          className="mt-4 inline-block rounded-lg bg-white px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50"
        >
          {t(locale, 'home.browse')}
        </Link>
      </section>

      {featured.length > 0 ? (
        <section>
          <h2 className="mb-4 text-xl font-semibold">{t(locale, 'home.featured')}</h2>
          <ProductGrid items={featured} locale={locale} />
        </section>
      ) : null}
    </div>
  );
}
