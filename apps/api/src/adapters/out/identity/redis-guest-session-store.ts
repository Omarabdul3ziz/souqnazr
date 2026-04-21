import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { RedisClient } from '../redis/redis.client';
import type {
  GuestSessionSnapshot,
  GuestSessionStore,
} from '../../../application/identity/ports/guest-session-store.port';

const GUEST_TTL_SEC = 30 * 24 * 3600; // 30 days
const KEY = (id: string) => `guest:${id}`;

interface StoredGuest {
  createdAt: number;
  consumed: boolean;
}

@Injectable()
export class RedisGuestSessionStore implements GuestSessionStore {
  constructor(@Inject(RedisClient) private readonly redis: RedisClient) {}

  async issue(): Promise<GuestSessionSnapshot> {
    const id = randomUUID();
    const payload: StoredGuest = { createdAt: Date.now(), consumed: false };
    await this.redis.client.set(KEY(id), JSON.stringify(payload), 'EX', GUEST_TTL_SEC);
    return { id, createdAt: new Date(payload.createdAt), consumed: false };
  }

  async get(id: string): Promise<GuestSessionSnapshot | null> {
    const raw = await this.redis.client.get(KEY(id));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredGuest;
    return { id, createdAt: new Date(parsed.createdAt), consumed: parsed.consumed };
  }

  async markConsumed(id: string): Promise<void> {
    const raw = await this.redis.client.get(KEY(id));
    if (!raw) return;
    const parsed = JSON.parse(raw) as StoredGuest;
    parsed.consumed = true;
    const ttl = await this.redis.client.ttl(KEY(id));
    await this.redis.client.set(
      KEY(id),
      JSON.stringify(parsed),
      'EX',
      ttl > 0 ? ttl : GUEST_TTL_SEC,
    );
  }
}
