import type { Product, ProductId } from '../../../domain/catalog';
import type { Page, Paginated, ProductRepository } from '../ports/product-repository.port';

export class InMemoryProductRepository implements ProductRepository {
  private readonly store = new Map<string, Product>();

  async save(product: Product): Promise<void> {
    this.store.set(product.id.value, product);
  }

  async findById(id: ProductId): Promise<Product | null> {
    return this.store.get(id.value) ?? null;
  }

  async listBySeller(sellerId: string, page: Page): Promise<Paginated<Product>> {
    const all = Array.from(this.store.values()).filter((p) => p.sellerId === sellerId);
    return {
      items: all.slice(page.offset, page.offset + page.limit),
      total: all.length,
    };
  }

  async listActive(page: Page): Promise<Paginated<Product>> {
    const all = Array.from(this.store.values()).filter((p) => p.status === 'active');
    return {
      items: all.slice(page.offset, page.offset + page.limit),
      total: all.length,
    };
  }

  size(): number {
    return this.store.size;
  }
}
