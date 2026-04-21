import { ValidationError } from '../../application/shared/errors';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class UserId {
  readonly value: string;
  private constructor(value: string) {
    this.value = value;
  }
  static of(value: string): UserId {
    if (!UUID_RE.test(value)) throw new ValidationError(`invalid user id: ${value}`);
    return new UserId(value);
  }
  equals(other: UserId): boolean {
    return this.value === other.value;
  }
  toString(): string {
    return this.value;
  }
}
