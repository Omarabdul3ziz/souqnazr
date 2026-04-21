import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Role } from '../../../../domain/identity';

export const ROLES_KEY = 'sq:roles';

// Attach to a route to require authentication + at least one of the listed roles.
// Routes without this decorator are public (the guard opts out).
// Use @Roles() with no args to require authentication without a specific role.
export const Roles = (...roles: Role[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const req = context.switchToHttp().getRequest<Request>();
    const principal = req.principal;

    if (required === undefined) return true; // route not decorated → public

    if (!principal || principal.kind !== 'user') {
      throw new UnauthorizedException('authentication required');
    }
    if (required.length > 0 && !required.includes(principal.role)) {
      throw new ForbiddenException('insufficient role');
    }
    return true;
  }
}
