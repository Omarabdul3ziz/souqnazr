import type { Locale } from '@/lib/locale';
import { isLocale } from '@/lib/locale';
import { AuthForm } from '@/components/AuthForm';

export default async function RegisterPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = (isLocale(raw) ? raw : 'ar') as Locale;
  return <AuthForm locale={locale} mode="register" />;
}
