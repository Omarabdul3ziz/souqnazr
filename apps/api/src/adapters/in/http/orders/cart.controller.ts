import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UsePipes,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import { AddToCartUseCase } from '../../../../application/orders/use-cases/add-to-cart.use-case';
import { GetMyCartUseCase } from '../../../../application/orders/use-cases/get-my-cart.use-case';
import { ZodValidationPipe } from '../shared/zod-validation.pipe';
import { ownerFromPrincipal } from './principal-to-owner';

const addSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().positive().max(50),
});
type AddBody = z.infer<typeof addSchema>;

@ApiTags('cart')
@Controller('cart')
export class CartController {
  constructor(
    @Inject(AddToCartUseCase) private readonly add: AddToCartUseCase,
    @Inject(GetMyCartUseCase) private readonly get: GetMyCartUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get the current principal cart (guest or user)' })
  async mine(@Req() req: Request) {
    const owner = ownerFromPrincipal(req);
    const snap = await this.get.execute({ owner });
    return snap ?? { items: [], totalMinor: 0 };
  }

  @Post('items')
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ZodValidationPipe(addSchema))
  @ApiOperation({ summary: 'Add a product to the current cart' })
  async addItem(@Body() body: AddBody, @Req() req: Request): Promise<{ cartId: string }> {
    const owner = ownerFromPrincipal(req);
    return this.add.execute({ owner, productId: body.productId, quantity: body.quantity });
  }
}
