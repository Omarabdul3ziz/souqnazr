import { Module } from '@nestjs/common';
import { CreateProductUseCase } from '../application/catalog/use-cases/create-product.use-case';
import { GetProductUseCase } from '../application/catalog/use-cases/get-product.use-case';
import { ListSellerProductsUseCase } from '../application/catalog/use-cases/list-seller-products.use-case';
import { ListActiveProductsUseCase } from '../application/catalog/use-cases/list-active-products.use-case';
import { PRODUCT_REPOSITORY } from '../application/catalog/tokens';
import { PostgresProductRepository } from '../adapters/out/persistence/catalog/postgres-product.repository';
import { ProductController } from '../adapters/in/http/catalog/product.controller';

@Module({
  controllers: [ProductController],
  providers: [
    CreateProductUseCase,
    GetProductUseCase,
    ListSellerProductsUseCase,
    ListActiveProductsUseCase,
    { provide: PRODUCT_REPOSITORY, useClass: PostgresProductRepository },
  ],
})
export class CatalogModule {}
