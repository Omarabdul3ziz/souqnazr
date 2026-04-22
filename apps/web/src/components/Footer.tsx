import { t, type Locale } from '@/lib/locale';

export function Footer({ locale }: { locale: Locale }) {
  return (
    <footer className="border-t border-slate-200 bg-white px-4 py-6 text-sm text-slate-500">
      © {new Date().getFullYear()} {t(locale, 'brand')}
    </footer>
  );
}
