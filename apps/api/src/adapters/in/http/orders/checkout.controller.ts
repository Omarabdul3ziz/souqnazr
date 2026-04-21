import {
  Body,
  Controller,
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
import { CheckoutUseCase } from '../../../../application/orders/use-cases/checkout.use-case';
import { ZodValidationPipe } from '../shared/zod-validation.pipe';
import { ownerFromPrincipal } from './principal-to-owner';

const bodySchema = z.object({ paymentMethod: z.enum(['cod', 'online']) });
type CheckoutBody = z.infer<typeof bodySchema>;

@ApiTags('checkout')
@Controller('checkout')
export class CheckoutController {
  constructor(@Inject(CheckoutUseCase) private readonly checkout: CheckoutUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ZodValidationPipe(bodySchema))
  @ApiOperation({ summary: 'Create an Order from the current cart' })
  async placeOrder(@Body() body: CheckoutBody, @Req() req: Request) {
    const buyer = ownerFromPrincipal(req);
    const out = await this.checkout.execute({ buyer, paymentMethod: body.paymentMethod });
    return out;
  }
}
