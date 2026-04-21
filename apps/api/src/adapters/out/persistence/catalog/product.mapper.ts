import type { Product as PrismaProduct } from '@prisma/client';
import {
  Product,
  type FrameMaterial,
  type FrameShape,
  type Gender,
  type ProductStatus,
} from '../../../../domain/catalog';

export function toDomain(row: PrismaProduct): Product {
  return Product.rehydrate({
    id: row.id,
    sellerId: row.sellerId,
    name: { ar: row.nameAr, ...(row.nameEn ? { en: row.nameEn } : {}) },
    description: {
      ar: row.descriptionAr,
      ...(row.descriptionEn ? { en: row.descriptionEn } : {}),
    },
    frame: {
      brand: row.brand,
      shape: row.frameShape as FrameShape,
      material: row.frameMaterial as FrameMaterial,
      color: row.frameColor,
      gender: row.gender as Gender,
    },
    priceMinor: row.priceMinor,
    currency: row.currency as 'EGP',
    stock: row.stock,
    status: row.status as ProductStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export function toPersistence(product: Product): PrismaProduct {
  const snap = product.snapshot();
  return {
    id: snap.id,
    sellerId: snap.sellerId,
    nameAr: snap.name.ar,
    nameEn: snap.name.en ?? null,
    descriptionAr: snap.description.ar,
    descriptionEn: snap.description.en ?? null,
    brand: snap.frame.brand,
    frameShape: snap.frame.shape,
    frameMaterial: snap.frame.material,
    frameColor: snap.frame.color,
    gender: snap.frame.gender,
    priceMinor: snap.priceMinor,
    currency: snap.currency,
    stock: snap.stock,
    status: snap.status,
    createdAt: snap.createdAt,
    updatedAt: snap.updatedAt,
  };
}
