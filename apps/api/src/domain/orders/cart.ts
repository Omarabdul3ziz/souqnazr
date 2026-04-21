import { ValidationError } from '../../application/shared/errors';
import { AggregateRoot } from '../shared';
import { ownerKey, type OwnerId } from './owner-id';

export interface CartItemSnapshot {
  productId: string;
  quantity: number;
  unitPriceMinor: number;
  sellerId: string;
}

export interface CartSnapshot {
  id: string;
  owner: OwnerId;
  items: CartItemSnapshot[];
  updatedAt: Date;
}

class CartId {
  constructor(readonly value: string) {}
  equals(other: CartId): boolean {
    return this.value === other.value;
  }
}

export class Cart extends AggregateRoot<CartId> {
  private _owner: OwnerId;
  private _items: CartItemSnapshot[];
  private _updatedAt: Date;

  private constructor(id: CartId, owner: OwnerId, items: CartItemSnapshot[], updatedAt: Date) {
    super(id);
    this._owner = owner;
    this._items = items;
    this._updatedAt = updatedAt;
  }

  static create(id: string, owner: OwnerId, now: Date): Cart {
    return new Cart(new CartId(id), owner, [], now);
  }

  static rehydrate(snapshot: CartSnapshot): Cart {
    return new Cart(new CartId(snapshot.id), snapshot.owner, snapshot.items, snapshot.updatedAt);
  }

  addOrBumpItem(
    input: { productId: string; quantity: number; unitPriceMinor: number; sellerId: string },
    now: Date,
  ): void {
    if (!Number.isInteger(input.quantity) || input.quantity < 1) {
      throw new ValidationError('quantity must be a positive integer');
    }
    const existing = this._items.find((i) => i.productId === input.productId);
    if (existing) {
      existing.quantity += input.quantity;
    } else {
      this._items.push({ ...input });
    }
    this._updatedAt = now;
  }

  removeItem(productId: string, now: Date): void {
    this._items = this._items.filter((i) => i.productId !== productId);
    this._updatedAt = now;
  }

  setOwner(newOwner: OwnerId, now: Date): void {
    this._owner = newOwner;
    this._updatedAt = now;
  }

  clear(now: Date): void {
    this._items = [];
    this._updatedAt = now;
  }

  merge(other: Cart, now: Date): void {
    for (const otherItem of other._items) {
      this.addOrBumpItem(otherItem, now);
    }
  }

  get owner(): OwnerId {
    return this._owner;
  }
  get ownerKey(): string {
    return ownerKey(this._owner);
  }
  get items(): readonly CartItemSnapshot[] {
    return this._items;
  }
  get isEmpty(): boolean {
    return this._items.length === 0;
  }

  totalMinor(): number {
    return this._items.reduce((acc, i) => acc + i.unitPriceMinor * i.quantity, 0);
  }

  snapshot(): CartSnapshot {
    return {
      id: this.id.value,
      owner: this._owner,
      items: this._items.map((i) => ({ ...i })),
      updatedAt: this._updatedAt,
    };
  }
}
