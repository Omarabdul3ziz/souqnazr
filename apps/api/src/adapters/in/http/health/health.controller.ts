import { Controller, Get, HttpCode, HttpStatus, Inject, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { PrismaService } from '../../../out/persistence/prisma.service';
import { RedisClient } from '../../../out/redis/redis.client';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RedisClient) private readonly redis: RedisClient,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Liveness + dependency probe' })
  async check(@Res() res: Response): Promise<void> {
    const [dbOk, redisOk] = await Promise.all([this.checkDb(), this.redis.ping()]);
    const ok = dbOk && redisOk;
    res.status(ok ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE).json({
      ok,
      ts: Date.now(),
      checks: {
        db: dbOk ? 'up' : 'down',
        redis: redisOk ? 'up' : 'down',
      },
    });
  }

  private async checkDb(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
