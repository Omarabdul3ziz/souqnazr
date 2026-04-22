import Link from 'next/link';
import type { Locale } from '@/lib/locale';
import { isLocale, t } from '@/lib/locale';

export default async function CheckoutSuccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ orderId?: string }>;
}) {
  const { locale: raw } = await params;
  const { orderId } = await searchParams;
  const locale = (isLocale(raw) ? raw : 'ar') as Locale;
  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-8 text-center">
      <h1 className="text-2xl font-semibold text-brand-700">{t(locale, 'checkout.success')}</h1>
      {orderId ? (
        <div className="text-sm text-slate-500">
          {t(locale, 'checkout.orderId')}: <code className="font-mono">{orderId}</code>
        </div>
      ) : null}
      <Link
        href={`/${locale}/products`}
        className="inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
      >
        {t(locale, 'checkout.continueShopping')}
      </Link>
    </div>
  );
}
