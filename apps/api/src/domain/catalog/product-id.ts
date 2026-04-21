import { ValidationError } from '../../application/shared/errors';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ProductId {
  readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static of(value: string): ProductId {
    if (!UUID_RE.test(value)) {
      throw new ValidationError(`invalid product id: ${value}`);
    }
    return new ProductId(value);
  }

  equals(other: ProductId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
