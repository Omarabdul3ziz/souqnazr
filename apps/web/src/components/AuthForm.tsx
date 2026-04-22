'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { t, type Locale } from '@/lib/locale';

export function AuthForm({ locale, mode }: { locale: Locale; mode: 'register' | 'login' }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = (): void => {
    setErr(null);
    startTransition(async () => {
      const res = await fetch(`/${locale}/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        setErr(body?.message ?? 'error');
        return;
      }
      router.push(`/${locale}/me`);
      router.refresh();
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="mx-auto max-w-sm space-y-4 rounded-xl border border-slate-200 bg-white p-6"
    >
      <h1 className="text-xl font-semibold">
        {mode === 'register' ? t(locale, 'auth.register') : t(locale, 'auth.login')}
      </h1>
      <label className="block text-sm">
        <div className="mb-1 text-slate-700">{t(locale, 'auth.email')}</div>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2"
          autoComplete="email"
        />
      </label>
      <label className="block text-sm">
        <div className="mb-1 text-slate-700">{t(locale, 'auth.password')}</div>
        <input
          type="password"
          required
          minLength={mode === 'register' ? 10 : 1}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2"
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
      >
        {t(locale, 'auth.submit')}
      </button>
      {err ? <div className="text-sm text-red-600">{err}</div> : null}
      <div className="text-xs text-slate-500">
        {mode === 'register' ? (
          <>
            {t(locale, 'auth.havingAccount')}{' '}
            <Link href={`/${locale}/auth/login`} className="text-brand-700 underline">
              {t(locale, 'auth.haveAccount')}
            </Link>
          </>
        ) : (
          <>
            {t(locale, 'auth.noAccount')}{' '}
            <Link href={`/${locale}/auth/register`} className="text-brand-700 underline">
              {t(locale, 'auth.register')}
            </Link>
          </>
        )}
      </div>
    </form>
  );
}
