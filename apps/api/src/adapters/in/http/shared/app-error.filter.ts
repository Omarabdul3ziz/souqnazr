import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../../application/shared/errors';
import { ERROR_MESSAGES_AR } from '../../../../shared/i18n/error-messages';

@Catch(AppError)
export class AppErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(AppErrorFilter.name);

  catch(error: AppError, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();
    const status = this.statusFor(error);
    if (status >= 500) this.logger.error(error.message, error.stack);
    const locale = request.locale ?? 'ar';
    const fallbackAr = ERROR_MESSAGES_AR[error.code] ?? error.message;
    response.status(status).json({
      code: error.code,
      message: locale === 'ar' ? fallbackAr : error.message,
      messageEn: error.message,
      messageAr: fallbackAr,
    });
  }

  private statusFor(error: AppError): number {
    if (error instanceof NotFoundError) return HttpStatus.NOT_FOUND;
    if (error instanceof ValidationError) return HttpStatus.BAD_REQUEST;
    if (error instanceof ConflictError) return HttpStatus.CONFLICT;
    if (error instanceof ForbiddenError) return HttpStatus.FORBIDDEN;
    return HttpStatus.INTERNAL_SERVER_ERROR;
  }
}
