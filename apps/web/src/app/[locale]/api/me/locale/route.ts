import { NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as { locale: 'ar' | 'en' };
  const res = await apiFetch<{ locale: 'ar' | 'en' }>(`/auth/me/locale`, {
    method: 'PATCH',
    body,
  });
  return NextResponse.json(
    res.ok ? (res.data ?? {}) : { code: res.errorCode, message: res.errorMessage },
    { status: res.status },
  );
}
