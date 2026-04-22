import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { isLocale, dirFor, type Locale } from '@/lib/locale';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { LocaleShell } from '@/components/LocaleShell';

export default async function LocaleLayout(props: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await props.params;
  if (!isLocale(locale)) notFound();
  const dir = dirFor(locale as Locale);
  return (
    <LocaleShell dir={dir} lang={locale}>
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col">
        <Header locale={locale as Locale} />
        <main className="flex-1 px-4 py-6">{props.children}</main>
        <Footer locale={locale as Locale} />
      </div>
    </LocaleShell>
  );
}
