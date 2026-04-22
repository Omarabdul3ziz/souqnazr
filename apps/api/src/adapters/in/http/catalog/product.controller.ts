import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UsePipes,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { CreateProductUseCase } from '../../../../application/catalog/use-cases/create-product.use-case';
import { GetProductUseCase } from '../../../../application/catalog/use-cases/get-product.use-case';
import { ListSellerProductsUseCase } from '../../../../application/catalog/use-cases/list-seller-products.use-case';
import { ListActiveProductsUseCase } from '../../../../application/catalog/use-cases/list-active-products.use-case';
import { ZodValidationPipe } from '../shared/zod-validation.pipe';
import { Roles } from '../identity/roles.guard';
import { createProductSchema, type CreateProductBody } from './create-product.dto';
import { toProductJson } from './product.serializer';

function compactLocalized(lt: { ar: string; en?: string | undefined }): {
  ar: string;
  en?: string;
} {
  return lt.en !== undefined ? { ar: lt.ar, en: lt.en } : { ar: lt.ar };
}

@ApiTags('catalog')
@Controller()
export class ProductController {
  constructor(
    @Inject(CreateProductUseCase) private readonly createProduct: CreateProductUseCase,
    @Inject(GetProductUseCase) private readonly getProduct: GetProductUseCase,
    @Inject(ListSellerProductsUseCase)
    private readonly listSellerProducts: ListSellerProductsUseCase,
    @Inject(ListActiveProductsUseCase)
    private readonly listActiveProducts: ListActiveProductsUseCase,
  ) {}

  @Post('products')
  @Roles('seller')
  @HttpCode(HttpStatus.CREATED)
  @UsePipes(new ZodValidationPipe(createProductSchema))
  @ApiOperation({ summary: 'Create a product for the signed-in seller' })
  async create(@Body() body: CreateProductBody, @Req() req: Request): Promise<{ id: string }> {
    if (req.principal?.kind !== 'user') {
      throw new ForbiddenException('seller authentication required');
    }
    const { id } = await this.createProduct.execute({
      sellerId: req.principal.userId,
      name: compactLocalized(body.name),
      description: compactLocalized(body.description),
      frame: body.frame,
      priceMinor: body.priceMinor,
      stock: body.stock,
    });
    return { id };
  }

  @Get('products')
  @ApiOperation({ summary: 'List all active products (public)' })
  async list(@Query('limit') limit?: string, @Query('offset') offset?: string) {
    const result = await this.listActiveProducts.execute({
      limit: Math.min(Math.max(Number(limit ?? 20), 1), 100),
      offset: Math.max(Number(offset ?? 0), 0),
    });
    return { items: result.items.map(toProductJson), total: result.total };
  }

  @Get('products/:id')
  @ApiOperation({ summary: 'Get a product by id' })
  async get(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const snap = await this.getProduct.execute({ id });
    return toProductJson(snap);
  }

  @Get('stores/:sellerId/products')
  @ApiOperation({ summary: "List a seller's products" })
  async listBySeller(
    @Param('sellerId', new ParseUUIDPipe({ version: '4' })) sellerId: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    const result = await this.listSellerProducts.execute({
      sellerId,
      limit: Math.min(Math.max(Number(limit ?? 20), 1), 100),
      offset: Math.max(Number(offset ?? 0), 0),
    });
    return {
      items: result.items.map(toProductJson),
      total: result.total,
    };
  }
}
