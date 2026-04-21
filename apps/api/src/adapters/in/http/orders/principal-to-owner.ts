import type { Request } from 'express';
import { UnauthorizedException } from '@nestjs/common';
import type { OwnerId } from '../../../../domain/orders';

// Guest-first flow: carts, checkout, orders all accept a guest principal.
export function ownerFromPrincipal(req: Request): OwnerId {
  const p = req.principal;
  if (!p) throw new UnauthorizedException('no principal resolved');
  return p.kind === 'user'
    ? { kind: 'user', userId: p.userId }
    : { kind: 'guest', guestId: p.guestId };
}
