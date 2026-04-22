import type { Locale } from '@/lib/locale';
import { isLocale, t } from '@/lib/locale';
import { CheckoutForm } from '@/components/CheckoutForm';

export default async function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = (isLocale(raw) ? raw : 'ar') as Locale;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{t(locale, 'checkout.title')}</h1>
      <CheckoutForm locale={locale} />
    </div>
  );
}
