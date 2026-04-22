import { NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';

export async function POST(): Promise<NextResponse> {
  const res = await apiFetch<void>(`/auth/logout`, { method: 'POST' });
  const response = NextResponse.json({}, { status: res.status });
  for (const c of res.setCookies) response.headers.append('set-cookie', c);
  return response;
}
