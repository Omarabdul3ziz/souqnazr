import { Injectable, Logger } from '@nestjs/common';
import type { GuestDataOwner } from '../../../../application/identity/ports/guest-data-owner.port';

// Stub — the Catalog context does not yet persist guest-scoped data. When
// product_events / wishlist tables land, swap the noop for real reassignment.
@Injectable()
export class CatalogGuestDataOwner implements GuestDataOwner {
  readonly name = 'catalog';
  private readonly logger = new Logger(CatalogGuestDataOwner.name);

  async reassignOwner(guestId: string, userId: string): Promise<void> {
    this.logger.debug(`guest merge (no-op): guest=${guestId} user=${userId}`);
  }
}
