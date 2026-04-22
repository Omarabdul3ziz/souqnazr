import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import { Roles } from '../identity/roles.guard';
import { ZodValidationPipe } from '../shared/zod-validation.pipe';
import { ListSubscriptionTiersUseCase } from '../../../../application/monetization/use-cases/list-tiers.use-case';
import { SubscribeToTierUseCase } from '../../../../application/monetization/use-cases/subscribe-to-tier.use-case';
import { FEATURE_FLAGS } from '../../../../application/monetization/tokens';
import type {
  FeatureFlags,
  FlagKey,
} from '../../../../application/monetization/ports/feature-flags.port';

const subscribeBody = z.object({ tierId: z.string().uuid() });
const setFlagBody = z.object({ enabled: z.boolean() });

@ApiTags('monetization')
@Controller()
export class MonetizationController {
  constructor(
    @Inject(ListSubscriptionTiersUseCase) private readonly listTiers: ListSubscriptionTiersUseCase,
    @Inject(SubscribeToTierUseCase) private readonly subscribe: SubscribeToTierUseCase,
    @Inject(FEATURE_FLAGS) private readonly flags: FeatureFlags,
  ) {}

  @Get('subscription-tiers')
  @ApiOperation({ summary: 'Public list of active subscription tiers' })
  async tiers() {
    return { items: await this.listTiers.execute() };
  }

  @Post('seller/subscription')
  @Roles('seller')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Activate or switch the seller subscription to a tier' })
  async subscribeTier(
    @Body(new ZodValidationPipe(subscribeBody)) body: { tierId: string },
    @Req() req: Request,
  ) {
    if (req.principal?.kind !== 'user') throw new UnauthorizedException();
    return this.subscribe.execute({ sellerId: req.principal.userId, tierId: body.tierId });
  }

  @Get('admin/flags')
  @Roles('admin')
  @ApiOperation({ summary: 'List all feature flags' })
  async getFlags() {
    return { items: await this.flags.all() };
  }

  @Post('admin/flags/:key')
  @Roles('admin')
  @ApiOperation({ summary: 'Toggle a feature flag' })
  async setFlag(
    @Param('key') key: string,
    @Body(new ZodValidationPipe(setFlagBody)) body: { enabled: boolean },
    @Req() req: Request,
  ) {
    if (req.principal?.kind !== 'user') throw new UnauthorizedException();
    const allowed: FlagKey[] = [
      'subscription_enabled',
      'commission_enabled',
      'promoted_listings_enabled',
    ];
    if (!allowed.includes(key as FlagKey)) {
      throw new UnauthorizedException(`unknown flag ${key}`);
    }
    await this.flags.setEnabled(key as FlagKey, body.enabled, req.principal.userId);
    return { ok: true };
  }
}
