import { ValidationError } from '../../application/shared/errors';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class Email {
  readonly value: string;
  private constructor(value: string) {
    this.value = value;
  }
  static of(raw: string): Email {
    const v = raw.trim().toLowerCase();
    if (!EMAIL_RE.test(v) || v.length > 254) {
      throw new ValidationError(`invalid email: ${raw}`);
    }
    return new Email(v);
  }
  equals(other: Email): boolean {
    return this.value === other.value;
  }
  toString(): string {
    return this.value;
  }
}
