import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import type { Locale } from '@/lib/locale';
import { formatEGP, isLocale, t } from '@/lib/locale';
import type { ProductJson, Recommendations } from '@/lib/types';
import { AddToCartButton } from '@/components/AddToCartButton';

async function loadProduct(id: string, locale: Locale): Promise<ProductJson | null> {
  const res = await apiFetch<ProductJson>(`/products/${id}`, { locale });
  return res.ok ? res.data : null;
}

async function loadSimilar(id: string, locale: Locale): Promise<ProductJson[]> {
  const res = await apiFetch<Recommendations>(`/products/${id}/similar?limit=4`, { locale });
  if (!res.ok || !res.data) return [];
  const ids = res.data.items.map((i) => i.productId);
  const results = await Promise.all(
    ids.map((pid) => apiFetch<ProductJson>(`/products/${pid}`, { locale })),
  );
  return results.filter((r) => r.ok && r.data).map((r) => r.data as ProductJson);
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: raw, id } = await params;
  const locale = (isLocale(raw) ? raw : 'ar') as Locale;
  const product = await loadProduct(id, locale);
  if (!product) notFound();
  // Record a view (best-effort, non-blocking)
  void apiFetch(`/products/${product.id}/view`, { method: 'POST', locale });
  const similar = await loadSimilar(product.id, locale);
  const title = product.name[locale] ?? product.name.ar;
  const desc = product.description[locale] ?? product.description.ar;
  return (
    <article className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="aspect-square rounded-2xl bg-slate-100" />
        <div className="space-y-3">
          <div className="text-sm text-slate-500">{product.frame.brand}</div>
          <h1 className="text-2xl font-semibold">{title}</h1>
          <div className="text-xl text-brand-700">{formatEGP(product.priceMinor, locale)}</div>
          <dl className="mt-2 grid grid-cols-2 gap-2 text-sm text-slate-700">
            <dt>{t(locale, 'seller.shape')}</dt>
            <dd className="text-end">{product.frame.shape}</dd>
            <dt>{t(locale, 'seller.material')}</dt>
            <dd className="text-end">{product.frame.material}</dd>
            <dt>{t(locale, 'seller.color')}</dt>
            <dd className="text-end">{product.frame.color}</dd>
            <dt>{t(locale, 'seller.gender')}</dt>
            <dd className="text-end">{product.frame.gender}</dd>
            <dt>{t(locale, 'product.stock')}</dt>
            <dd className="text-end">{product.stock}</dd>
          </dl>
          <p className="text-sm text-slate-600">{desc}</p>
          <AddToCartButton
            locale={locale}
            productId={product.id}
            disabled={product.stock === 0 || product.status !== 'active'}
          />
        </div>
      </div>

      {similar.length > 0 ? (
        <section>
          <h2 className="mb-4 text-lg font-semibold">{t(locale, 'product.similar')}</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {similar.map((p) => (
              <Link
                key={p.id}
                href={`/${locale}/products/${p.id}`}
                className="rounded-xl border border-slate-200 bg-white p-3 hover:border-brand-500"
              >
                <div className="aspect-square rounded-lg bg-slate-100" />
                <div className="mt-2 text-sm">{p.name[locale] ?? p.name.ar}</div>
                <div className="text-xs text-brand-700">{formatEGP(p.priceMinor, locale)}</div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
