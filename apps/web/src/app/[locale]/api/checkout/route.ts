import { NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';
import type { CheckoutResponse } from '@/lib/types';

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as {
    paymentMethod: 'cod' | 'online';
    shippingAddress?: { governorate: string };
  };
  const res = await apiFetch<CheckoutResponse>(`/checkout`, { method: 'POST', body });
  const response = NextResponse.json(
    res.ok ? (res.data ?? {}) : { code: res.errorCode, message: res.errorMessage },
    { status: res.status },
  );
  for (const c of res.setCookies) response.headers.append('set-cookie', c);
  return response;
}
