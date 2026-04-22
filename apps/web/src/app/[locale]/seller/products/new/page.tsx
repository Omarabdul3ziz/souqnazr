import type { Locale } from '@/lib/locale';
import { isLocale, t } from '@/lib/locale';
import { CreateProductForm } from '@/components/CreateProductForm';

export default async function NewProductPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = (isLocale(raw) ? raw : 'ar') as Locale;
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t(locale, 'seller.createProduct')}</h1>
      <CreateProductForm locale={locale} />
    </div>
  );
}
