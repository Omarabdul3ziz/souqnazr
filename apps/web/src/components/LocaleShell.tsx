'use client';

import { useEffect, type ReactNode } from 'react';

// Applies lang/dir to <html> from a client boundary so we don't have to render
// the root layout conditionally for each locale.
export function LocaleShell({
  dir,
  lang,
  children,
}: {
  dir: 'rtl' | 'ltr';
  lang: string;
  children: ReactNode;
}) {
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [dir, lang]);
  return <>{children}</>;
}
