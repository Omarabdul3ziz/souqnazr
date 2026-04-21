import { ValidationError } from '../../application/shared/errors';

export type Currency = 'EGP';

export class Money {
  readonly amountMinor: number;
  readonly currency: Currency;

  private constructor(amountMinor: number, currency: Currency) {
    this.amountMinor = amountMinor;
    this.currency = currency;
  }

  static of(amountMinor: number, currency: Currency = 'EGP'): Money {
    if (!Number.isInteger(amountMinor)) {
      throw new ValidationError(
        `money amount must be an integer in minor units, got ${amountMinor}`,
      );
    }
    if (amountMinor < 0) {
      throw new ValidationError(`money amount cannot be negative: ${amountMinor}`);
    }
    if (currency !== 'EGP') {
      throw new ValidationError(`unsupported currency: ${currency}`);
    }
    return new Money(amountMinor, currency);
  }

  equals(other: Money): boolean {
    return this.amountMinor === other.amountMinor && this.currency === other.currency;
  }
}
