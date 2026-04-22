import { NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as { tierId: string };
  const res = await apiFetch<{ subscriptionId: string }>(`/seller/subscription`, {
    method: 'POST',
    body,
  });
  return NextResponse.json(
    res.ok ? (res.data ?? {}) : { code: res.errorCode, message: res.errorMessage },
    { status: res.status },
  );
}
