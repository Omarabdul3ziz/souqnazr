import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { apiFetch } from '@/lib/api';

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as { intentId: string };
  const res = await apiFetch<{ applied: boolean }>(`/webhooks/payments/stub`, {
    method: 'POST',
    body: { eventId: randomUUID(), intentId: body.intentId, outcome: 'succeeded' },
  });
  return NextResponse.json(res.ok ? (res.data ?? {}) : {}, { status: res.status });
}
