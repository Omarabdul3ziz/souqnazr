import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type {
  FeatureFlags,
  FlagKey,
  FlagRow,
} from '../../../../application/monetization/ports/feature-flags.port';

const CACHE_TTL_MS = 30_000;

@Injectable()
export class PostgresFeatureFlags implements FeatureFlags {
  private cache: Map<FlagKey, { enabled: boolean; expiresAt: number }> = new Map();

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async isEnabled(key: FlagKey): Promise<boolean> {
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.enabled;
    const row = await this.prisma.featureFlag.findUnique({ where: { key } });
    const enabled = row?.enabled ?? false;
    this.cache.set(key, { enabled, expiresAt: Date.now() + CACHE_TTL_MS });
    return enabled;
  }

  async setEnabled(key: FlagKey, enabled: boolean, updatedBy: string): Promise<void> {
    await this.prisma.featureFlag.upsert({
      where: { key },
      create: { key, enabled, updatedBy },
      update: { enabled, updatedBy },
    });
    this.cache.set(key, { enabled, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  clearCache(): void {
    this.cache.clear();
  }

  async all(): Promise<FlagRow[]> {
    const rows = await this.prisma.featureFlag.findMany();
    return rows.map((r) => ({
      key: r.key as FlagKey,
      enabled: r.enabled,
      payload: r.payload as unknown,
      updatedAt: r.updatedAt,
      updatedBy: r.updatedBy,
    }));
  }
}
