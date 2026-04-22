import { NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await ctx.params;
  const body = await request.json();
  const res = await apiFetch<{ shipmentId: string; carrierHandle: string }>(
    `/orders/${id}/ready-to-ship`,
    { method: 'POST', body },
  );
  return NextResponse.json(
    res.ok ? (res.data ?? {}) : { code: res.errorCode, message: res.errorMessage },
    { status: res.status },
  );
}
