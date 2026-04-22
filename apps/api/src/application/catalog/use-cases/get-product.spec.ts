import { describe, expect, it } from 'vitest';
import { GetProductUseCase } from './get-product.use-case';
import { CreateProductUseCase } from './create-product.use-case';
import { InMemoryProductRepository } from '../__testing__/in-memory-product-repository';
import { FixedClock, RecordingEventBus, SequenceIdGenerator } from '../__testing__/fakes';
import { NullSubscriptionRepository, OffFeatureFlags } from '../__testing__/monetization-fakes';
import { NotFoundError } from '../../shared/errors';

function subject() {
  const repo = new InMemoryProductRepository();
  const clock = new FixedClock(new Date('2026-04-20T12:00:00Z'));
  const ids = new SequenceIdGenerator();
  const bus = new RecordingEventBus();
  return {
    repo,
    create: new CreateProductUseCase(
      repo,
      clock,
      ids,
      bus,
      new OffFeatureFlags(),
      new NullSubscriptionRepository(),
    ),
    get: new GetProductUseCase(repo),
  };
}

const input = {
  sellerId: '550e8400-e29b-41d4-a716-446655440099',
  name: { ar: 'نظارة', en: 'Glasses' },
  description: { ar: 'وصف', en: 'desc' },
  frame: {
    brand: 'Ray-Ban',
    shape: 'aviator' as const,
    material: 'metal' as const,
    color: 'gold',
    gender: 'unisex' as const,
  },
  priceMinor: 150000,
  stock: 3,
};

describe('GetProductUseCase', () => {
  it('returns a snapshot for an existing product', async () => {
    const { create, get } = subject();
    const { id } = await create.execute(input);
    const snap = await get.execute({ id });
    expect(snap.id).toBe(id);
    expect(snap.priceMinor).toBe(150000);
    expect(snap.status).toBe('pending_moderation');
  });

  it('throws NotFoundError for unknown id', async () => {
    const { get } = subject();
    await expect(get.execute({ id: '550e8400-e29b-41d4-a716-446655440000' })).rejects.toThrow(
      NotFoundError,
    );
  });
});
