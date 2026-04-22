'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { t, type Locale } from '@/lib/locale';

const SHAPES = [
  'round',
  'square',
  'rectangular',
  'oval',
  'cat_eye',
  'aviator',
  'wayfarer',
  'geometric',
  'browline',
  'rimless',
];
const MATERIALS = ['acetate', 'metal', 'titanium', 'plastic', 'wood', 'mixed'];
const GENDERS = ['men', 'women', 'unisex', 'kids'];

export function CreateProductForm({ locale }: { locale: Locale }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({
    nameAr: '',
    nameEn: '',
    descAr: '',
    descEn: '',
    brand: '',
    shape: 'aviator',
    material: 'metal',
    color: 'black',
    gender: 'unisex',
    priceMinor: 10000,
    stock: 1,
  });

  const update = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = (): void => {
    setErr(null);
    startTransition(async () => {
      const body = {
        name: { ar: form.nameAr, ...(form.nameEn ? { en: form.nameEn } : {}) },
        description: { ar: form.descAr, ...(form.descEn ? { en: form.descEn } : {}) },
        frame: {
          brand: form.brand,
          shape: form.shape,
          material: form.material,
          color: form.color,
          gender: form.gender,
        },
        priceMinor: Number(form.priceMinor),
        stock: Number(form.stock),
      };
      const res = await fetch(`/${locale}/api/seller/products`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { message?: string } | null;
        setErr(json?.message ?? 'error');
        return;
      }
      router.push(`/${locale}/seller`);
      router.refresh();
    });
  };

  const input = (label: string, key: keyof typeof form, type = 'text') => (
    <label className="block text-sm">
      <div className="mb-1 text-slate-700">{label}</div>
      <input
        type={type}
        value={String(form[key])}
        onChange={(e) =>
          update(
            key,
            (type === 'number'
              ? Number(e.target.value)
              : e.target.value) as (typeof form)[typeof key],
          )
        }
        className="w-full rounded-lg border border-slate-300 px-3 py-2"
        required={type !== 'text' ? false : key !== 'nameEn' && key !== 'descEn'}
      />
    </label>
  );

  const select = (label: string, key: keyof typeof form, options: string[]) => (
    <label className="block text-sm">
      <div className="mb-1 text-slate-700">{label}</div>
      <select
        value={String(form[key])}
        onChange={(e) => update(key, e.target.value as (typeof form)[typeof key])}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-2"
    >
      {input(t(locale, 'seller.nameAr'), 'nameAr')}
      {input(t(locale, 'seller.nameEn'), 'nameEn')}
      {input(t(locale, 'seller.descAr'), 'descAr')}
      {input(t(locale, 'seller.descEn'), 'descEn')}
      {input(t(locale, 'seller.brand'), 'brand')}
      {select(t(locale, 'seller.shape'), 'shape', SHAPES)}
      {select(t(locale, 'seller.material'), 'material', MATERIALS)}
      {input(t(locale, 'seller.color'), 'color')}
      {select(t(locale, 'seller.gender'), 'gender', GENDERS)}
      {input(t(locale, 'seller.price'), 'priceMinor', 'number')}
      {input(t(locale, 'seller.stock'), 'stock', 'number')}
      <div className="md:col-span-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {t(locale, 'seller.submit')}
        </button>
        {err ? <div className="mt-2 text-sm text-red-600">{err}</div> : null}
      </div>
    </form>
  );
}
