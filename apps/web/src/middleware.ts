import { type NextRequest, NextResponse } from 'next/server';

const LOCALES = ['ar', 'en'];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const seg = pathname.split('/')[1] ?? '';
  if (LOCALES.includes(seg)) return NextResponse.next();
  if (pathname === '/' || pathname === '') {
    const url = req.nextUrl.clone();
    url.pathname = '/ar';
    return NextResponse.redirect(url);
  }
  const url = req.nextUrl.clone();
  url.pathname = `/ar${pathname.startsWith('/') ? pathname : `/${pathname}`}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!api|_next|.*\\..*|manifest.webmanifest|sw.js|icons|favicon.ico).*)'],
};
