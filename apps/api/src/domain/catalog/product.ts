import { AggregateRoot } from '../shared';
import { ValidationError } from '../../application/shared/errors';
import { ProductId } from './product-id';
import { Money } from './money';
import { LocalizedText } from './localized-text';
import { FrameMetadata } from './frame-metadata';
import { assertTransition, type ProductStatus } from './product-status';
import { ProductCreated, ProductPriceChanged, ProductStatusChanged } from './events';

export interface ProductSnapshot {
  id: string;
  sellerId: string;
  name: { ar: string; en?: string };
  description: { ar: string; en?: string };
  frame: {
    brand: string;
    shape: FrameMetadata['shape'];
    material: FrameMetadata['material'];
    color: string;
    gender: FrameMetadata['gender'];
  };
  priceMinor: number;
  currency: 'EGP';
  stock: number;
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
}

export class Product extends AggregateRoot<ProductId> {
  private _sellerId: string;
  private _name: LocalizedText;
  private _description: LocalizedText;
  private _frame: FrameMetadata;
  private _price: Money;
  private _stock: number;
  private _status: ProductStatus;
  private _createdAt: Date;
  private _updatedAt: Date;

  private constructor(params: {
    id: ProductId;
    sellerId: string;
    name: LocalizedText;
    description: LocalizedText;
    frame: FrameMetadata;
    price: Money;
    stock: number;
    status: ProductStatus;
    createdAt: Date;
    updatedAt: Date;
  }) {
    super(params.id);
    this._sellerId = params.sellerId;
    this._name = params.name;
    this._description = params.description;
    this._frame = params.frame;
    this._price = params.price;
    this._stock = params.stock;
    this._status = params.status;
    this._createdAt = params.createdAt;
    this._updatedAt = params.updatedAt;
  }

  // Factory for new products — starts in pending_moderation.
  static create(params: {
    id: ProductId;
    sellerId: string;
    name: { ar: string; en?: string };
    description: { ar: string; en?: string };
    frame: Parameters<typeof FrameMetadata.of>[0];
    priceMinor: number;
    stock: number;
    now: Date;
  }): Product {
    if (!params.sellerId || params.sellerId.trim().length === 0) {
      throw new ValidationError('sellerId is required');
    }
    if (!Number.isInteger(params.stock) || params.stock < 0) {
      throw new ValidationError(`stock must be a non-negative integer, got ${params.stock}`);
    }

    const product = new Product({
      id: params.id,
      sellerId: params.sellerId,
      name: LocalizedText.of(params.name),
      description: LocalizedText.of(params.description),
      frame: FrameMetadata.of(params.frame),
      price: Money.of(params.priceMinor, 'EGP'),
      stock: params.stock,
      status: 'pending_moderation',
      createdAt: params.now,
      updatedAt: params.now,
    });
    product.recordEvent(new ProductCreated(product.id, product._sellerId, params.now));
    return product;
  }

  // Rehydrate from persistence — does not record events.
  static rehydrate(snapshot: ProductSnapshot): Product {
    return new Product({
      id: ProductId.of(snapshot.id),
      sellerId: snapshot.sellerId,
      name: LocalizedText.of(snapshot.name),
      description: LocalizedText.of(snapshot.description),
      frame: FrameMetadata.of(snapshot.frame),
      price: Money.of(snapshot.priceMinor, snapshot.currency),
      stock: snapshot.stock,
      status: snapshot.status,
      createdAt: snapshot.createdAt,
      updatedAt: snapshot.updatedAt,
    });
  }

  changePrice(newPriceMinor: number, now: Date): void {
    const newPrice = Money.of(newPriceMinor, 'EGP');
    if (newPrice.equals(this._price)) return;
    const old = this._price.amountMinor;
    this._price = newPrice;
    this._updatedAt = now;
    this.recordEvent(new ProductPriceChanged(this.id, old, newPrice.amountMinor, now));
  }

  adjustStock(delta: number, now: Date): void {
    if (!Number.isInteger(delta)) {
      throw new ValidationError(`stock delta must be an integer, got ${delta}`);
    }
    const next = this._stock + delta;
    if (next < 0) {
      throw new ValidationError(`stock cannot go negative: ${this._stock} + ${delta}`);
    }
    this._stock = next;
    this._updatedAt = now;
  }

  approve(now: Date): void {
    this.transition('active', now);
  }

  hide(now: Date): void {
    this.transition('hidden', now);
  }

  archive(now: Date): void {
    this.transition('archived', now);
  }

  private transition(to: ProductStatus, now: Date): void {
    const from = this._status;
    if (from === to) return;
    assertTransition(from, to);
    this._status = to;
    this._updatedAt = now;
    this.recordEvent(new ProductStatusChanged(this.id, from, to, now));
  }

  snapshot(): ProductSnapshot {
    return {
      id: this.id.value,
      sellerId: this._sellerId,
      name: { ar: this._name.ar, ...(this._name.en !== undefined ? { en: this._name.en } : {}) },
      description: {
        ar: this._description.ar,
        ...(this._description.en !== undefined ? { en: this._description.en } : {}),
      },
      frame: {
        brand: this._frame.brand,
        shape: this._frame.shape,
        material: this._frame.material,
        color: this._frame.color,
        gender: this._frame.gender,
      },
      priceMinor: this._price.amountMinor,
      currency: this._price.currency,
      stock: this._stock,
      status: this._status,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
    };
  }

  // Read accessors for use cases that don't want the full snapshot.
  get sellerId(): string {
    return this._sellerId;
  }
  get status(): ProductStatus {
    return this._status;
  }
  get priceMinor(): number {
    return this._price.amountMinor;
  }
  get stock(): number {
    return this._stock;
  }
}
