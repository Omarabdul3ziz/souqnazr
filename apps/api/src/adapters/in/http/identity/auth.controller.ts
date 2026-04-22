import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UsePipes,
} from '@nestjs/common';
import { z } from 'zod';
import { PrismaService } from '../../../out/persistence/prisma.service';

const localeBody = z.object({ locale: z.enum(['ar', 'en']) });
type LocaleBody = z.infer<typeof localeBody>;
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { ConfigService } from '../../../../shared/config/config.service';
import { RegisterWithEmailUseCase } from '../../../../application/identity/use-cases/register-with-email.use-case';
import { SignInWithEmailUseCase } from '../../../../application/identity/use-cases/sign-in-with-email.use-case';
import { RefreshSessionUseCase } from '../../../../application/identity/use-cases/refresh-session.use-case';
import { SignOutUseCase } from '../../../../application/identity/use-cases/sign-out.use-case';
import { StartSocialSignInUseCase } from '../../../../application/identity/use-cases/start-social-sign-in.use-case';
import { CompleteSocialSignInUseCase } from '../../../../application/identity/use-cases/complete-social-sign-in.use-case';
import { RequestAccountDeletionUseCase } from '../../../../application/identity/use-cases/request-account-deletion.use-case';
import { ExportMyDataUseCase } from '../../../../application/identity/use-cases/export-my-data.use-case';
import { ZodValidationPipe } from '../shared/zod-validation.pipe';
import {
  loginSchema,
  registerSchema,
  startSocialSchema,
  type LoginBody,
  type RegisterBody,
} from './auth.dtos';
import { clearAuthCookies, setAccessCookie, setRefreshCookie } from './cookies';
import { COOKIE } from './principal';
import { Roles } from './roles.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    @Inject(RegisterWithEmailUseCase) private readonly register: RegisterWithEmailUseCase,
    @Inject(SignInWithEmailUseCase) private readonly signIn: SignInWithEmailUseCase,
    @Inject(RefreshSessionUseCase) private readonly refresh: RefreshSessionUseCase,
    @Inject(SignOutUseCase) private readonly signOut: SignOutUseCase,
    @Inject(StartSocialSignInUseCase) private readonly startSocial: StartSocialSignInUseCase,
    @Inject(CompleteSocialSignInUseCase)
    private readonly completeSocial: CompleteSocialSignInUseCase,
    @Inject(RequestAccountDeletionUseCase)
    private readonly requestDeletion: RequestAccountDeletionUseCase,
    @Inject(ExportMyDataUseCase) private readonly exportData: ExportMyDataUseCase,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ZodValidationPipe(registerSchema))
  @ApiOperation({ summary: 'Register a new seller account with email + password' })
  async handleRegister(
    @Body() body: RegisterBody,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ userId: string; role: string }> {
    const guestId = req.cookies?.[COOKIE.guest];
    const out = await this.register.execute({
      email: body.email,
      password: body.password,
      intendedRole: 'seller',
      guestId,
    });
    setAccessCookie(res, this.config, out.session.accessToken);
    setRefreshCookie(res, this.config, out.session.refreshToken);
    return { userId: out.userId, role: out.role };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ZodValidationPipe(loginSchema))
  @ApiOperation({ summary: 'Sign in with email + password' })
  async handleLogin(
    @Body() body: LoginBody,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ userId: string; role: string }> {
    const guestId = req.cookies?.[COOKIE.guest];
    const out = await this.signIn.execute({
      email: body.email,
      password: body.password,
      guestId,
    });
    setAccessCookie(res, this.config, out.session.accessToken);
    setRefreshCookie(res, this.config, out.session.refreshToken);
    return { userId: out.userId, role: out.role };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate the refresh token and mint a new access token' })
  async handleRefresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ ok: true }> {
    const refresh = req.cookies?.[COOKIE.refresh];
    if (!refresh) throw new UnauthorizedException('missing refresh cookie');
    const pair = await this.refresh.execute({ refreshToken: refresh });
    setAccessCookie(res, this.config, pair.accessToken);
    setRefreshCookie(res, this.config, pair.refreshToken);
    return { ok: true };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke the current refresh token and clear cookies' })
  async handleLogout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    const refresh = req.cookies?.[COOKIE.refresh];
    if (refresh) await this.signOut.execute({ refreshToken: refresh });
    clearAuthCookies(res, this.config);
  }

  @Get('me')
  @ApiOperation({ summary: 'Return the current principal' })
  handleMe(@Req() req: Request) {
    const p = req.principal;
    if (!p) return { kind: 'guest', guestId: null, locale: req.locale ?? 'ar' };
    return { ...p, locale: req.locale ?? 'ar' };
  }

  @Patch('me/locale')
  @Roles()
  @ApiOperation({ summary: 'Update the current user locale preference' })
  async setLocale(
    @Body(new ZodValidationPipe(localeBody)) body: LocaleBody,
    @Req() req: Request,
  ): Promise<{ locale: 'ar' | 'en' }> {
    if (req.principal?.kind !== 'user') throw new UnauthorizedException();
    await this.prisma.user.update({
      where: { id: req.principal.userId },
      data: { locale: body.locale },
    });
    return { locale: body.locale };
  }

  @Get('google/start')
  @ApiOperation({ summary: 'Begin Google OAuth authorization' })
  async handleGoogleStart(
    @Query('returnUrl') returnUrl: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const parsed = startSocialSchema.safeParse({ returnUrl });
    const target = parsed.success ? parsed.data.returnUrl : '/';
    const start = await this.startSocial.execute({ provider: 'google', returnUrl: target });
    // Persist the PKCE verifier + returnUrl for the callback; state is the key.
    // For dev-mode provider we tuck the verifier into a short-lived cookie.
    res.cookie(`sq_oauth_${start.state}`, start.pkceVerifier, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.get('COOKIE_SECURE'),
      path: '/auth/google/callback',
      maxAge: 10 * 60 * 1000,
    });
    res.cookie(`sq_oauth_${start.state}_ret`, target, {
      httpOnly: true,
      sameSite: 'lax',
      secure: this.config.get('COOKIE_SECURE'),
      path: '/auth/google/callback',
      maxAge: 10 * 60 * 1000,
    });
    res.redirect(start.redirectUrl);
  }

  @Get('google/callback')
  @ApiOperation({ summary: 'Complete Google OAuth authorization' })
  async handleGoogleCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    if (!code || !state) throw new UnauthorizedException('missing code or state');
    const verifier = req.cookies?.[`sq_oauth_${state}`];
    const returnUrl = req.cookies?.[`sq_oauth_${state}_ret`] ?? '/';
    if (!verifier) throw new UnauthorizedException('missing pkce verifier');

    const guestId = req.cookies?.[COOKIE.guest];
    const out = await this.completeSocial.execute({
      provider: 'google',
      code,
      pkceVerifier: verifier,
      state,
      guestId,
    });
    setAccessCookie(res, this.config, out.session.accessToken);
    setRefreshCookie(res, this.config, out.session.refreshToken);
    res.clearCookie(`sq_oauth_${state}`, { path: '/auth/google/callback' });
    res.clearCookie(`sq_oauth_${state}_ret`, { path: '/auth/google/callback' });
    res.redirect(returnUrl);
  }

  @Get('me/export')
  @Roles()
  @ApiOperation({ summary: 'Export my personal data (PDPL)' })
  async handleExport(@Req() req: Request) {
    if (req.principal?.kind !== 'user') {
      throw new UnauthorizedException('authentication required');
    }
    return this.exportData.execute({ userId: req.principal.userId });
  }

  @Post('me/delete')
  @Roles()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary:
      'Request account deletion (30-day purge) — POST /auth/me/delete (alias: DELETE /auth/me)',
  })
  async handleDelete(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ purgeAfter: string }> {
    if (req.principal?.kind !== 'user') {
      throw new UnauthorizedException('authentication required');
    }
    const out = await this.requestDeletion.execute({ userId: req.principal.userId });
    clearAuthCookies(res, this.config);
    return { purgeAfter: out.purgeAfter.toISOString() };
  }
}
