import Link from 'next/link';
import { formatEGP, type Locale } from '@/lib/locale';
import type { ProductJson } from '@/lib/types';

export function ProductGrid({ items, locale }: { items: ProductJson[]; locale: Locale }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((p) => (
        <Link
          key={p.id}
          href={`/${locale}/products/${p.id}`}
          className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand-500 hover:shadow-sm"
        >
          <div className="aspect-square rounded-lg bg-slate-100" />
          <div className="mt-2 text-sm text-slate-500">{p.frame.brand}</div>
          <div className="font-medium">{p.name[locale] ?? p.name.ar}</div>
          <div className="mt-auto text-sm text-brand-700">{formatEGP(p.priceMinor, locale)}</div>
        </Link>
      ))}
    </div>
  );
}
