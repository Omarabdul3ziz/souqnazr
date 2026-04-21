export abstract class Entity<Id> {
  readonly id: Id;

  protected constructor(id: Id) {
    this.id = id;
  }

  equals(other: Entity<Id>): boolean {
    return other instanceof Entity && this.id === other.id;
  }
}
