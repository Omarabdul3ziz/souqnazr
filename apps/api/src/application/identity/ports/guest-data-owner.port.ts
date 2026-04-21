// Each bounded context that holds guest-addressable data implements this port so the
// identity application can reassign ownership on sign-in. Implementations receive the
// Prisma transaction client and must be idempotent.
export interface GuestDataOwner {
  readonly name: string;
  reassignOwner(guestId: string, userId: string, tx: unknown): Promise<void>;
}
