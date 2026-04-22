import type { Product, ProductId } from '../../../domain/catalog';

export interface Page {
  limit: number;
  offset: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
}

export interface ProductRepository {
  save(product: Product): Promise<void>;
  findById(id: ProductId): Promise<Product | null>;
  listBySeller(sellerId: string, page: Page): Promise<Paginated<Product>>;
  listActive(page: Page): Promise<Paginated<Product>>;
}
