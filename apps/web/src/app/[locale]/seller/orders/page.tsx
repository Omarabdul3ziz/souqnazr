import { redirect } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import type { Locale } from '@/lib/locale';
import { formatEGP, isLocale, t } from '@/lib/locale';
import { ReadyToShipForm } from '@/components/ReadyToShipForm';

interface MeResponse {
  kind: 'user' | 'guest';
  userId?: string;
  role?: string;
}

interface OrderRow {
  id: string;
  status: string;
  totalMinor: number;
  paymentMethod: string;
  createdAt: string;
}

export default async function SellerOrdersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = (isLocale(raw) ? raw : 'ar') as Locale;
  const me = await apiFetch<MeResponse>(`/auth/me`, { locale });
  if (!me.ok || me.data?.kind !== 'user' || me.data.role !== 'seller') {
    redirect(`/${locale}/auth/login`);
  }
  const res = await apiFetch<{ items: OrderRow[] }>(`/seller/orders`, { locale });
  const orders = res.ok && res.data ? res.data.items : [];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t(locale, 'seller.myOrders')}</h1>
      {orders.length === 0 ? (
        <p className="text-sm text-slate-500">{t(locale, 'seller.noOrders')}</p>
      ) : (
        <ul className="space-y-2">
          {orders.map((o) => (
            <li
              key={o.id}
              className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-sm"
            >
              <div className="flex items-center justify-between">
                <div className="font-mono text-xs">{o.id}</div>
                <div className="text-brand-700">{formatEGP(o.totalMinor, locale)}</div>
              </div>
              <div className="text-xs text-slate-500">
                {o.status} · {o.paymentMethod}
              </div>
              {['awaiting_cod', 'paid'].includes(o.status) ? (
                <ReadyToShipForm locale={locale} orderId={o.id} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
