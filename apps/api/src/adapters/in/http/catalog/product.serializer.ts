import type { ProductSnapshot } from '../../../../domain/catalog';

export interface ProductJson {
  id: string;
  sellerId: string;
  name: { ar: string; en?: string };
  description: { ar: string; en?: string };
  frame: {
    brand: string;
    shape: string;
    material: string;
    color: string;
    gender: string;
  };
  priceMinor: number;
  currency: string;
  stock: number;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export function toProductJson(s: ProductSnapshot): ProductJson {
  return {
    id: s.id,
    sellerId: s.sellerId,
    name: s.name,
    description: s.description,
    frame: s.frame,
    priceMinor: s.priceMinor,
    currency: s.currency,
    stock: s.stock,
    status: s.status,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  };
}
