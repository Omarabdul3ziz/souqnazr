import { describe, expect, it } from 'vitest';
import { CreateProductUseCase } from './create-product.use-case';
import { InMemoryProductRepository } from '../__testing__/in-memory-product-repository';
import { FixedClock, RecordingEventBus, SequenceIdGenerator } from '../__testing__/fakes';
import { NullSubscriptionRepository, OffFeatureFlags } from '../__testing__/monetization-fakes';
import { ValidationError } from '../../shared/errors';

function subject() {
  const repo = new InMemoryProductRepository();
  const clock = new FixedClock(new Date('2026-04-20T12:00:00Z'));
  const ids = new SequenceIdGenerator();
  const bus = new RecordingEventBus();
  const flags = new OffFeatureFlags();
  const subs = new NullSubscriptionRepository();
  const uc = new CreateProductUseCase(repo, clock, ids, bus, flags, subs);
  return { uc, repo, bus };
}

const validInput = {
  sellerId: '550e8400-e29b-41d4-a716-446655440099',
  name: { ar: 'نظارة', en: 'Glasses' },
  description: { ar: 'وصف تجريبي', en: 'test description' },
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

describe('CreateProductUseCase', () => {
  it('persists the product and publishes ProductCreated', async () => {
    const { uc, repo, bus } = subject();
    const out = await uc.execute(validInput);
    expect(out.id).toMatch(/^[0-9a-f-]+$/);
    expect(repo.size()).toBe(1);
    expect(bus.published.map((e) => e.name)).toEqual(['catalog.product.created']);
  });

  it('rejects invalid input and does not persist', async () => {
    const { uc, repo, bus } = subject();
    await expect(uc.execute({ ...validInput, priceMinor: -1 })).rejects.toThrow(ValidationError);
    expect(repo.size()).toBe(0);
    expect(bus.published).toHaveLength(0);
  });
});
