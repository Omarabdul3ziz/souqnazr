import type { Role } from '../../../../domain/identity';

export type Principal =
  | { kind: 'user'; userId: string; role: Role; guestId?: string | undefined }
  | { kind: 'guest'; guestId: string };

export const COOKIE = {
  access: 'sq_access',
  refresh: 'sq_refresh',
  guest: 'sq_guest',
} as const;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      principal?: Principal;
    }
  }
}
