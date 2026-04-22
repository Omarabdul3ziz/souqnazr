import { Inject, Injectable } from '@nestjs/common';
import type { Product, ProductId } from '../../../../domain/catalog';
import type {
  Page,
  Paginated,
  ProductRepository,
} from '../../../../application/catalog/ports/product-repository.port';
import { PrismaService } from '../prisma.service';
import { toDomain, toPersistence } from './product.mapper';

@Injectable()
export class PostgresProductRepository implements ProductRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async save(product: Product): Promise<void> {
    const data = toPersistence(product);
    await this.prisma.product.upsert({
      where: { id: data.id },
      create: data,
      update: data,
    });
  }

  async findById(id: ProductId): Promise<Product | null> {
    const row = await this.prisma.product.findUnique({ where: { id: id.value } });
    return row ? toDomain(row) : null;
  }

  async listBySeller(sellerId: string, page: Page): Promise<Paginated<Product>> {
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where: { sellerId },
        orderBy: { createdAt: 'desc' },
        take: page.limit,
        skip: page.offset,
      }),
      this.prisma.product.count({ where: { sellerId } }),
    ]);
    return { items: rows.map(toDomain), total };
  }

  async listActive(page: Page): Promise<Paginated<Product>> {
    const where = { status: 'active' };
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: page.limit,
        skip: page.offset,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { items: rows.map(toDomain), total };
  }
}
