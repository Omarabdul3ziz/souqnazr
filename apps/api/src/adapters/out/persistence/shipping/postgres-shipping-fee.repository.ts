import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type {
  ShippingFeeLookup,
  ShippingFeeRepository,
} from '../../../../application/shipping/ports/shipping-fee-repository.port';

@Injectable()
export class PostgresShippingFeeRepository implements ShippingFeeRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async lookup(input: ShippingFeeLookup): Promise<number | null> {
    const exact = await this.prisma.shippingFeeRule.findUnique({
      where: {
        governorate_weightBandKg: {
          governorate: input.governorate,
          weightBandKg: input.weightBandKg,
        },
      },
    });
    if (exact) return exact.feeMinor;
    const fallback = await this.prisma.shippingFeeRule.findUnique({
      where: {
        governorate_weightBandKg: { governorate: 'default', weightBandKg: input.weightBandKg },
      },
    });
    return fallback?.feeMinor ?? null;
  }
}
