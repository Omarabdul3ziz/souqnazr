export interface GuestSessionSnapshot {
  id: string;
  createdAt: Date;
  consumed: boolean;
}

export interface GuestSessionStore {
  issue(): Promise<GuestSessionSnapshot>;
  get(id: string): Promise<GuestSessionSnapshot | null>;
  markConsumed(id: string): Promise<void>;
}
