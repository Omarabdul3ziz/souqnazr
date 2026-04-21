import { describe, expect, it } from 'vitest';
import { Product } from './product';
import { ProductId } from './product-id';
import { ValidationError } from '../../application/shared/errors';

const VALID_ID = '550e8400-e29b-41d4-a716-446655440000';
const VALID_SELLER = '550e8400-e29b-41d4-a716-446655440001';
const NOW = new Date('2026-04-20T12:00:00Z');

function validProduct() {
  return Product.create({
    id: ProductId.of(VALID_ID),
    sellerId: VALID_SELLER,
    name: { ar: 'نظارة شمسية', en: 'Sunglasses' },
    description: { ar: 'نظارة شمسية كلاسيكية', en: 'Classic sunglasses' },
    frame: {
      brand: 'Ray-Ban',
      shape: 'aviator',
      material: 'metal',
      color: 'gold',
      gender: 'unisex',
    },
    priceMinor: 150000,
    stock: 5,
    now: NOW,
  });
}

describe('Product.create', () => {
  it('creates a product in pending_moderation and emits ProductCreated', () => {
    const p = validProduct();
    const snap = p.snapshot();
    expect(snap.status).toBe('pending_moderation');
    expect(snap.priceMinor).toBe(150000);
    expect(snap.currency).toBe('EGP');
    const events = p.pullPendingEvents();
    expect(events).toHaveLength(1);
    expect(events[0]!.name).toBe('catalog.product.created');
  });

  it('rejects zero-length Arabic name', () => {
    expect(() =>
      Product.create({
        id: ProductId.of(VALID_ID),
        sellerId: VALID_SELLER,
        name: { ar: '', en: 'x' },
        description: { ar: 'وصف', en: 'desc' },
        frame: { brand: 'B', shape: 'round', material: 'metal', color: 'gold', gender: 'men' },
        priceMinor: 1000,
        stock: 1,
        now: NOW,
      }),
    ).toThrow(ValidationError);
  });

  it('rejects negative stock', () => {
    expect(() =>
      Product.create({
        id: ProductId.of(VALID_ID),
        sellerId: VALID_SELLER,
        name: { ar: 'نظارة', en: 'x' },
        description: { ar: 'وصف', en: 'd' },
        frame: { brand: 'B', shape: 'round', material: 'metal', color: 'gold', gender: 'men' },
        priceMinor: 1000,
        stock: -1,
        now: NOW,
      }),
    ).toThrow(ValidationError);
  });

  it('rejects non-integer price', () => {
    expect(() =>
      Product.create({
        id: ProductId.of(VALID_ID),
        sellerId: VALID_SELLER,
        name: { ar: 'نظارة', en: 'x' },
        description: { ar: 'وصف', en: 'd' },
        frame: { brand: 'B', shape: 'round', material: 'metal', color: 'gold', gender: 'men' },
        priceMinor: 10.5,
        stock: 1,
        now: NOW,
      }),
    ).toThrow(ValidationError);
  });

  it('rejects unsupported frame shape', () => {
    expect(() =>
      Product.create({
        id: ProductId.of(VALID_ID),
        sellerId: VALID_SELLER,
        name: { ar: 'نظارة', en: 'x' },
        description: { ar: 'وصف', en: 'd' },
        // @ts-expect-error — deliberately invalid
        frame: { brand: 'B', shape: 'triangle', material: 'metal', color: 'gold', gender: 'men' },
        priceMinor: 1000,
        stock: 1,
        now: NOW,
      }),
    ).toThrow(ValidationError);
  });
});

describe('Product transitions', () => {
  it('pending → active emits ProductStatusChanged', () => {
    const p = validProduct();
    p.pullPendingEvents();
    p.approve(NOW);
    expect(p.status).toBe('active');
    const events = p.pullPendingEvents();
    expect(events).toHaveLength(1);
    expect(events[0]!.name).toBe('catalog.product.status_changed');
  });

  it('forbids active → pending', () => {
    const p = validProduct();
    p.approve(NOW);
    expect(() =>
      (p as unknown as { transition: (s: string, n: Date) => void }).transition(
        'pending_moderation',
        NOW,
      ),
    ).toThrow(ValidationError);
  });

  it('forbids archived → anything', () => {
    const p = validProduct();
    p.approve(NOW);
    p.archive(NOW);
    expect(() => p.approve(NOW)).toThrow(ValidationError);
    expect(() => p.hide(NOW)).toThrow(ValidationError);
  });

  it('is idempotent for same-status transitions', () => {
    const p = validProduct();
    p.pullPendingEvents();
    p.approve(NOW);
    p.pullPendingEvents();
    p.approve(NOW); // no-op
    expect(p.pullPendingEvents()).toHaveLength(0);
  });
});

describe('Product.changePrice', () => {
  it('emits an event when price changes', () => {
    const p = validProduct();
    p.pullPendingEvents();
    p.changePrice(160000, NOW);
    expect(p.priceMinor).toBe(160000);
    const events = p.pullPendingEvents();
    expect(events).toHaveLength(1);
    expect(events[0]!.name).toBe('catalog.product.price_changed');
  });

  it('no-ops when price is unchanged', () => {
    const p = validProduct();
    p.pullPendingEvents();
    p.changePrice(150000, NOW);
    expect(p.pullPendingEvents()).toHaveLength(0);
  });

  it('rejects negative price', () => {
    const p = validProduct();
    expect(() => p.changePrice(-1, NOW)).toThrow(ValidationError);
  });
});

describe('Product.adjustStock', () => {
  it('increments and decrements', () => {
    const p = validProduct();
    p.adjustStock(3, NOW);
    expect(p.stock).toBe(8);
    p.adjustStock(-2, NOW);
    expect(p.stock).toBe(6);
  });

  it('rejects driving stock negative', () => {
    const p = validProduct();
    expect(() => p.adjustStock(-100, NOW)).toThrow(ValidationError);
  });
});
