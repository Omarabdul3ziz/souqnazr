import { redirect } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import type { Locale } from '@/lib/locale';
import { isLocale, t } from '@/lib/locale';
import { MeActions } from '@/components/MeActions';

interface MeResponse {
  kind: 'user' | 'guest';
  userId?: string;
  role?: 'buyer' | 'seller' | 'moderator' | 'admin';
  locale?: 'ar' | 'en';
}

export default async function MePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = (isLocale(raw) ? raw : 'ar') as Locale;
  const res = await apiFetch<MeResponse>(`/auth/me`, { locale });
  const me = res.ok ? res.data : null;
  if (!me || me.kind !== 'user') redirect(`/${locale}/auth/login`);
  return (
    <div className="mx-auto max-w-md space-y-6 rounded-xl border border-slate-200 bg-white p-6">
      <h1 className="text-xl font-semibold">{t(locale, 'me.title')}</h1>
      <div className="text-sm text-slate-600">
        {t(locale, 'me.signedInAs')} <span className="font-mono">{me.userId}</span>
      </div>
      <div className="text-sm text-slate-500">{me.role}</div>
      <MeActions locale={locale} currentLocale={me.locale ?? locale} />
    </div>
  );
}
