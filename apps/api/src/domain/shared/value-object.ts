export abstract class ValueObject<T extends object> {
  protected readonly props: T;

  protected constructor(props: T) {
    this.props = Object.freeze({ ...props });
  }

  equals(other: ValueObject<T>): boolean {
    if (other === this) return true;
    const keys = Object.keys(this.props) as Array<keyof T>;
    return keys.every((k) => this.props[k] === other.props[k]);
  }
}
