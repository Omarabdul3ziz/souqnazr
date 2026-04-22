import { cookies } from 'next/headers';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

async function cookieHeader(): Promise<string> {
  const jar = await cookies();
  return jar
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');
}

export interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT';
  body?: unknown;
  locale?: string;
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  errorCode?: string;
  errorMessage?: string;
  setCookies: string[];
}

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<ApiResult<T>> {
  const headers = new Headers();
  headers.set('content-type', 'application/json');
  const cookie = await cookieHeader();
  if (cookie) headers.set('cookie', cookie);
  if (options.locale) headers.set('accept-language', options.locale);
  const init: RequestInit = {
    method: options.method ?? 'GET',
    cache: 'no-store',
    headers,
  };
  if (options.body !== undefined) init.body = JSON.stringify(options.body);
  const res = await fetch(`${BASE}${path}`, init);
  const setCookies = res.headers.getSetCookie?.() ?? [];
  const contentType = res.headers.get('content-type') ?? '';
  let data: unknown = null;
  if (contentType.includes('application/json')) {
    data = await res.json().catch(() => null);
  }
  if (!res.ok) {
    const err = (data as { code?: string; message?: string } | null) ?? null;
    const result: ApiResult<T> = { ok: false, status: res.status, data: null, setCookies };
    if (err?.code !== undefined) result.errorCode = err.code;
    if (err?.message !== undefined) result.errorMessage = err.message;
    return result;
  }
  return { ok: true, status: res.status, data: data as T, setCookies };
}
