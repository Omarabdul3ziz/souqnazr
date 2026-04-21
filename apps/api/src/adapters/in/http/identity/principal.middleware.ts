import { Inject, Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { ConfigService } from '../../../../shared/config/config.service';
import { SESSION_STORE, GUEST_SESSION_STORE } from '../../../../application/identity/tokens';
import type { SessionStore } from '../../../../application/identity/ports/session-store.port';
import type { GuestSessionStore } from '../../../../application/identity/ports/guest-session-store.port';
import { COOKIE, type Principal } from './principal';
import { setGuestCookie } from './cookies';

@Injectable()
export class PrincipalMiddleware implements NestMiddleware {
  constructor(
    @Inject(SESSION_STORE) private readonly sessions: SessionStore,
    @Inject(GUEST_SESSION_STORE) private readonly guests: GuestSessionStore,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    const access = req.cookies?.[COOKIE.access];
    const guestCookie = req.cookies?.[COOKIE.guest];

    if (access) {
      const principal = await this.sessions.verifyAccess(access);
      if (principal) {
        req.principal = {
          kind: 'user',
          userId: principal.userId,
          role: principal.role,
          ...(guestCookie ? { guestId: guestCookie } : {}),
        } satisfies Principal;
        return next();
      }
    }

    // Not authenticated → ensure a guest id exists
    let guestId = guestCookie;
    if (!guestId || !(await this.guests.get(guestId))) {
      const fresh = await this.guests.issue();
      guestId = fresh.id;
      setGuestCookie(res, this.config, guestId);
    }
    req.principal = { kind: 'guest', guestId };
    next();
  }
}
