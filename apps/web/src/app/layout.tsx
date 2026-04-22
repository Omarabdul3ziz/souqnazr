import './globals.css';
import type { ReactNode } from 'react';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';

export const metadata = {
  title: 'souqnazr',
  description: 'Eyewear marketplace for Egypt',
  manifest: '/manifest.webmanifest',
  themeColor: '#2a3f9c',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className="min-h-screen bg-brand-50 text-slate-900 antialiased">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
