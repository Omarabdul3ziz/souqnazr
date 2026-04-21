// Cart and order ownership. A principal is either a user or a guest.
export type OwnerId =
  | { readonly kind: 'user'; readonly userId: string }
  | { readonly kind: 'guest'; readonly guestId: string };

export function ownerKey(o: OwnerId): string {
  return o.kind === 'user' ? `u:${o.userId}` : `g:${o.guestId}`;
}

export function sameOwner(a: OwnerId, b: OwnerId): boolean {
  return ownerKey(a) === ownerKey(b);
}
