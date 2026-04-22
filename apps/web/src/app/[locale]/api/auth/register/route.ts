import { NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as { email: string; password: string };
  const res = await apiFetch<{ userId: string; role: string }>(`/auth/register`, {
    method: 'POST',
    body,
  });
  const response = NextResponse.json(
    res.ok ? (res.data ?? {}) : { code: res.errorCode, message: res.errorMessage },
    { status: res.status },
  );
  for (const c of res.setCookies) response.headers.append('set-cookie', c);
  return response;
}
