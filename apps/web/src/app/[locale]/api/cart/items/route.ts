import { NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as { productId: string; quantity: number };
  const res = await apiFetch<{ cartId: string }>(`/cart/items`, { method: 'POST', body });
  const response = NextResponse.json(
    res.ok ? (res.data ?? {}) : { code: res.errorCode, message: res.errorMessage },
    { status: res.status },
  );
  for (const c of res.setCookies) response.headers.append('set-cookie', c);
  return response;
}
