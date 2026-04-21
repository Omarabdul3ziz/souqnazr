import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { RecordProductViewUseCase } from '../../../../application/recommendations/use-cases/record-product-view.use-case';
import { RECOMMENDATION_ENGINE } from '../../../../application/recommendations/tokens';
import type { RecommendationEngine } from '../../../../application/recommendations/ports/recommendation-engine.port';
import { ownerFromPrincipal } from '../orders/principal-to-owner';

@ApiTags('recommendations')
@Controller()
export class RecommendationsController {
  constructor(
    @Inject(RECOMMENDATION_ENGINE) private readonly engine: RecommendationEngine,
    @Inject(RecordProductViewUseCase) private readonly recordView: RecordProductViewUseCase,
  ) {}

  @Post('products/:id/view')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Record that the current principal viewed a product' })
  async view(
    @Param('id', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Req() req: Request,
  ): Promise<void> {
    const viewer = ownerFromPrincipal(req);
    await this.recordView.execute({ viewer, productId });
  }

  @Get('products/:id/similar')
  @ApiOperation({ summary: 'List similar products (content-based)' })
  async similar(
    @Param('id', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Query('limit') limit?: string,
  ) {
    const n = Math.min(Math.max(Number(limit ?? 12), 1), 50);
    return { items: await this.engine.similarProducts(productId, n) };
  }

  @Get('products/:id/frequently-bought-together')
  @ApiOperation({ summary: 'List products frequently bought with this one' })
  async fbt(
    @Param('id', new ParseUUIDPipe({ version: '4' })) productId: string,
    @Query('limit') limit?: string,
  ) {
    const n = Math.min(Math.max(Number(limit ?? 8), 1), 50);
    return { items: await this.engine.frequentlyBoughtTogether(productId, n) };
  }

  @Get('me/recently-viewed')
  @ApiOperation({ summary: "Current principal's recently-viewed products" })
  async recentlyViewed(@Req() req: Request, @Query('limit') limit?: string) {
    const viewer = req.principal;
    if (!viewer) throw new UnauthorizedException();
    const owner = ownerFromPrincipal(req);
    const n = Math.min(Math.max(Number(limit ?? 20), 1), 50);
    return { items: await this.engine.recentlyViewed(owner, n) };
  }
}
