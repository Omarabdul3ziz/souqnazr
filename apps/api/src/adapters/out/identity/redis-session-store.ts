import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { SignJWT, jwtVerify } from 'jose';
import { RedisClient } from '../redis/redis.client';
import { ConfigService } from '../../../shared/config/config.service';
import type {
  SessionPair,
  SessionPrincipal,
  SessionStore,
} from '../../../application/identity/ports/session-store.port';
import type { Role, UserId } from '../../../domain/identity';

const REFRESH_KEY = (tokenHash: string) => `session:refresh:${tokenHash}`;
const CONSUMED_KEY = (tokenHash: string) => `session:consumed:${tokenHash}`;
const FAMILY_KEY = (familyId: string) => `session:family:${familyId}`;
const USER_FAMILIES_KEY = (userId: string) => `session:user-families:${userId}`;
const CONSUMED_TTL_SEC = 300; // 5 min replay-detection window after rotation

interface StoredRefresh {
  userId: string;
  role: Role;
  familyId: string;
  expiresAt: number;
}

@Injectable()
export class RedisSessionStore implements SessionStore {
  private readonly accessSecret: Uint8Array;
  private readonly accessTtlSec: number;
  private readonly refreshTtlSec: number;

  constructor(
    @Inject(RedisClient) private readonly redis: RedisClient,
    @Inject(ConfigService) config: ConfigService,
  ) {
    this.accessSecret = new TextEncoder().encode(config.get('JWT_ACCESS_SECRET'));
    this.accessTtlSec = config.get('JWT_ACCESS_TTL');
    this.refreshTtlSec = config.get('JWT_REFRESH_TTL');
  }

  async issue(user: { userId: UserId; role: Role }): Promise<SessionPair> {
    const familyId = randomBytes(16).toString('hex');
    return this.mint(user.userId.value, user.role, familyId);
  }

  async verifyAccess(accessToken: string): Promise<SessionPrincipal | null> {
    try {
      const { payload } = await jwtVerify(accessToken, this.accessSecret, {
        algorithms: ['HS256'],
      });
      if (typeof payload.sub !== 'string' || typeof payload.role !== 'string') return null;
      return { userId: payload.sub, role: payload.role as Role };
    } catch {
      return null;
    }
  }

  async rotate(refreshToken: string): Promise<SessionPair | null> {
    const oldHash = this.hash(refreshToken);
    const live = await this.redis.client.get(REFRESH_KEY(oldHash));

    if (!live) {
      // Maybe a replay of a recently-rotated token. If so, revoke the family.
      const consumed = await this.redis.client.get(CONSUMED_KEY(oldHash));
      if (consumed) {
        const parsed = JSON.parse(consumed) as StoredRefresh;
        await this.revokeFamily(parsed.familyId, parsed.userId);
      }
      return null;
    }

    const parsed = JSON.parse(live) as StoredRefresh;
    const isMember = await this.redis.client.sismember(FAMILY_KEY(parsed.familyId), oldHash);
    if (!isMember) {
      await this.revokeFamily(parsed.familyId, parsed.userId);
      return null;
    }

    const newRaw = this.mintRefreshSecret();
    const newHash = this.hash(newRaw);
    const newPayload: StoredRefresh = {
      userId: parsed.userId,
      role: parsed.role,
      familyId: parsed.familyId,
      expiresAt: Math.floor(Date.now() / 1000) + this.refreshTtlSec,
    };

    const pipeline = this.redis.client.multi();
    pipeline.del(REFRESH_KEY(oldHash));
    pipeline.srem(FAMILY_KEY(parsed.familyId), oldHash);
    pipeline.set(CONSUMED_KEY(oldHash), live, 'EX', CONSUMED_TTL_SEC);
    pipeline.set(REFRESH_KEY(newHash), JSON.stringify(newPayload), 'EX', this.refreshTtlSec);
    pipeline.sadd(FAMILY_KEY(parsed.familyId), newHash);
    pipeline.expire(FAMILY_KEY(parsed.familyId), this.refreshTtlSec);
    await pipeline.exec();

    const accessToken = await this.signAccess(parsed.userId, parsed.role);
    return {
      accessToken,
      accessTokenExpiresAt: new Date(Date.now() + this.accessTtlSec * 1000),
      refreshToken: newRaw,
      refreshTokenExpiresAt: new Date(Date.now() + this.refreshTtlSec * 1000),
    };
  }

  async revoke(refreshToken: string): Promise<void> {
    const h = this.hash(refreshToken);
    const live = await this.redis.client.get(REFRESH_KEY(h));
    await this.redis.client.del(REFRESH_KEY(h));
    if (live) {
      const parsed = JSON.parse(live) as StoredRefresh;
      await this.redis.client.srem(FAMILY_KEY(parsed.familyId), h);
    }
  }

  async revokeFamilyByUser(userId: UserId): Promise<void> {
    const families = await this.redis.client.smembers(USER_FAMILIES_KEY(userId.value));
    for (const familyId of families) {
      await this.revokeFamily(familyId, userId.value);
    }
  }

  private async mint(userId: string, role: Role, familyId: string): Promise<SessionPair> {
    const raw = this.mintRefreshSecret();
    const h = this.hash(raw);
    const payload: StoredRefresh = {
      userId,
      role,
      familyId,
      expiresAt: Math.floor(Date.now() / 1000) + this.refreshTtlSec,
    };
    await this.redis.client
      .multi()
      .set(REFRESH_KEY(h), JSON.stringify(payload), 'EX', this.refreshTtlSec)
      .sadd(FAMILY_KEY(familyId), h)
      .expire(FAMILY_KEY(familyId), this.refreshTtlSec)
      .sadd(USER_FAMILIES_KEY(userId), familyId)
      .expire(USER_FAMILIES_KEY(userId), this.refreshTtlSec)
      .exec();

    const accessToken = await this.signAccess(userId, role);
    return {
      accessToken,
      accessTokenExpiresAt: new Date(Date.now() + this.accessTtlSec * 1000),
      refreshToken: raw,
      refreshTokenExpiresAt: new Date(Date.now() + this.refreshTtlSec * 1000),
    };
  }

  private async revokeFamily(familyId: string, userId: string): Promise<void> {
    const members = await this.redis.client.smembers(FAMILY_KEY(familyId));
    const pipeline = this.redis.client.multi();
    for (const h of members) pipeline.del(REFRESH_KEY(h));
    pipeline.del(FAMILY_KEY(familyId));
    pipeline.srem(USER_FAMILIES_KEY(userId), familyId);
    await pipeline.exec();
  }

  private mintRefreshSecret(): string {
    return randomBytes(32).toString('base64url');
  }

  private hash(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }

  private async signAccess(userId: string, role: Role): Promise<string> {
    return new SignJWT({ role })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(userId)
      .setIssuedAt()
      .setExpirationTime(`${this.accessTtlSec}s`)
      .sign(this.accessSecret);
  }
}
