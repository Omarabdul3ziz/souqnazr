import type { CookieOptions, Response } from 'express';
import type { ConfigService } from '../../../../shared/config/config.service';
import { COOKIE } from './principal';

function baseOptions(config: ConfigService): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.get('COOKIE_SECURE'),
    domain: config.get('COOKIE_DOMAIN'),
    path: '/',
  };
}

export function setAccessCookie(res: Response, config: ConfigService, token: string): void {
  res.cookie(COOKIE.access, token, {
    ...baseOptions(config),
    maxAge: config.get('JWT_ACCESS_TTL') * 1000,
  });
}

export function setRefreshCookie(res: Response, config: ConfigService, token: string): void {
  res.cookie(COOKIE.refresh, token, {
    ...baseOptions(config),
    maxAge: config.get('JWT_REFRESH_TTL') * 1000,
    path: '/auth',
  });
}

export function setGuestCookie(res: Response, config: ConfigService, id: string): void {
  res.cookie(COOKIE.guest, id, {
    ...baseOptions(config),
    maxAge: 30 * 24 * 3600 * 1000,
  });
}

export function clearAuthCookies(res: Response, config: ConfigService): void {
  const opts = baseOptions(config);
  res.clearCookie(COOKIE.access, opts);
  res.clearCookie(COOKIE.refresh, { ...opts, path: '/auth' });
}
