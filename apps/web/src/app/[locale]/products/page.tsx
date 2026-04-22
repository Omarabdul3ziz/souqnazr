import { apiFetch } from '@/lib/api';
import type { Locale } from '@/lib/locale';
import { isLocale, t } from '@/lib/locale';
import type { Paginated, ProductJson } from '@/lib/types';
import { ProductGrid } from '@/components/ProductGrid';

export default async function ProductsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = (isLocale(raw) ? raw : 'ar') as Locale;
  const res = await apiFetch<Paginated<ProductJson>>(`/products?limit=24`, { locale });
  const items = res.ok && res.data ? res.data.items : [];
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{t(locale, 'nav.products')}</h1>
      {items.length === 0 ? (
        <p className="text-slate-500">{t(locale, 'common.loading')}</p>
      ) : (
        <ProductGrid items={items} locale={locale} />
      )}
    </div>
  );
}
