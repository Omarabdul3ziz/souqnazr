import { Inject, Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { PrismaService } from '../../../out/persistence/prisma.service';
import { isLocale, parseAcceptLanguage, type Locale } from '../../../../shared/i18n/locale';

@Injectable()
export class LocaleMiddleware implements NestMiddleware {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async use(req: Request, _res: Response, next: NextFunction): Promise<void> {
    const queryLocale = typeof req.query.locale === 'string' ? req.query.locale : null;
    if (queryLocale && isLocale(queryLocale)) {
      req.locale = queryLocale;
      return next();
    }
    if (req.principal?.kind === 'user') {
      const user = await this.prisma.user.findUnique({
        where: { id: req.principal.userId },
        select: { locale: true },
      });
      if (user && isLocale(user.locale)) {
        req.locale = user.locale;
        return next();
      }
    }
    const headerLocale = parseAcceptLanguage(req.headers['accept-language']);
    req.locale = (headerLocale ?? 'ar') as Locale;
    next();
  }
}
