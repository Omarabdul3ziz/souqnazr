export type Locale = 'ar' | 'en';

export const LOCALES: Locale[] = ['ar', 'en'];

export function isLocale(v: unknown): v is Locale {
  return v === 'ar' || v === 'en';
}

export function parseAcceptLanguage(header: string | undefined): Locale | null {
  if (!header) return null;
  for (const token of header.split(',').map((t) => t.trim().toLowerCase())) {
    const tag = token.split(';')[0]?.split('-')[0];
    if (tag === 'ar' || tag === 'en') return tag;
  }
  return null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      locale?: Locale;
    }
  }
}
