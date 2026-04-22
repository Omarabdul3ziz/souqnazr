import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { t, type Locale } from '@/lib/locale';

interface MeResponse {
  kind: 'user' | 'guest';
  userId?: string;
  role?: string;
  locale?: 'ar' | 'en';
}

async function readMe(locale: Locale): Promise<MeResponse | null> {
  const res = await apiFetch<MeResponse>('/auth/me', { locale });
  return res.ok ? res.data : null;
}

export async function Header({ locale }: { locale: Locale }) {
  const me = await readMe(locale);
  const other = locale === 'ar' ? 'en' : 'ar';
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="flex flex-wrap items-center gap-4 px-4 py-3">
        <Link href={`/${locale}`} className="text-lg font-semibold text-brand-700">
          {t(locale, 'brand')}
        </Link>
        <Link href={`/${locale}/products`} className="text-sm text-slate-700 hover:text-brand-600">
          {t(locale, 'nav.products')}
        </Link>
        <Link href={`/${locale}/cart`} className="text-sm text-slate-700 hover:text-brand-600">
          {t(locale, 'nav.cart')}
        </Link>
        {me?.kind === 'user' && me.role === 'seller' ? (
          <Link href={`/${locale}/seller`} className="text-sm text-slate-700 hover:text-brand-600">
            {t(locale, 'nav.seller')}
          </Link>
        ) : null}
        <div className="ms-auto flex items-center gap-3">
          <Link
            href={`/${other}`}
            className="rounded border border-slate-300 px-2 py-1 text-xs uppercase text-slate-700 hover:border-brand-500 hover:text-brand-600"
          >
            {other}
          </Link>
          {me?.kind === 'user' ? (
            <Link href={`/${locale}/me`} className="text-sm text-slate-700 hover:text-brand-600">
              {t(locale, 'nav.me')}
            </Link>
          ) : (
            <>
              <Link
                href={`/${locale}/auth/login`}
                className="text-sm text-slate-700 hover:text-brand-600"
              >
                {t(locale, 'nav.signIn')}
              </Link>
              <Link
                href={`/${locale}/auth/register`}
                className="rounded bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700"
              >
                {t(locale, 'nav.signUp')}
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
