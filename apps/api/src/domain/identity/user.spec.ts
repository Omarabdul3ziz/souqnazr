import { describe, expect, it } from 'vitest';
import { User } from './user';
import { UserId } from './user-id';
import { Email } from './email';
import { Identity } from './identity';
import { ValidationError } from '../../application/shared/errors';

const UID = '550e8400-e29b-41d4-a716-446655440101';
const NOW = new Date('2026-04-21T10:00:00Z');

function register() {
  return User.register({
    id: UserId.of(UID),
    primaryEmail: Email.of('buyer@example.com'),
    primaryRole: 'buyer',
    firstIdentity: Identity.of({ provider: 'password', externalId: 'buyer@example.com' }),
    now: NOW,
  });
}

describe('User.register', () => {
  it('emits UserRegistered + IdentityLinked', () => {
    const u = register();
    const events = u.pullPendingEvents();
    expect(events.map((e) => e.name)).toEqual([
      'identity.user.registered',
      'identity.identity.linked',
    ]);
    expect(u.primaryRole).toBe('buyer');
    expect(u.identities).toHaveLength(1);
  });

  it('refuses to create admin accounts', () => {
    expect(() =>
      User.register({
        id: UserId.of(UID),
        primaryEmail: Email.of('a@example.com'),
        primaryRole: 'admin',
        firstIdentity: Identity.of({ provider: 'password', externalId: 'a@example.com' }),
        now: NOW,
      }),
    ).toThrow(ValidationError);
  });
});

describe('User.linkIdentity', () => {
  it('adds a new identity once and emits IdentityLinked', () => {
    const u = register();
    u.pullPendingEvents();
    u.linkIdentity(Identity.of({ provider: 'google', externalId: 'google-123' }), NOW);
    expect(u.identities).toHaveLength(2);
    expect(u.pullPendingEvents().map((e) => e.name)).toEqual(['identity.identity.linked']);
  });

  it('is idempotent for same provider + externalId', () => {
    const u = register();
    u.pullPendingEvents();
    const id = Identity.of({ provider: 'google', externalId: 'google-123' });
    u.linkIdentity(id, NOW);
    u.pullPendingEvents();
    u.linkIdentity(id, NOW);
    expect(u.identities).toHaveLength(2);
    expect(u.pullPendingEvents()).toHaveLength(0);
  });
});

describe('User.upgradeToSeller', () => {
  it('upgrades a buyer to seller and emits event', () => {
    const u = register();
    u.pullPendingEvents();
    u.upgradeToSeller(NOW);
    expect(u.primaryRole).toBe('seller');
    expect(u.pullPendingEvents().map((e) => e.name)).toEqual(['identity.user.upgraded_to_seller']);
  });

  it('is idempotent for already-seller', () => {
    const u = register();
    u.upgradeToSeller(NOW);
    u.pullPendingEvents();
    u.upgradeToSeller(NOW);
    expect(u.pullPendingEvents()).toHaveLength(0);
  });
});

describe('User.markForDeletion', () => {
  it('soft-deletes, sets purge window, emits event', () => {
    const u = register();
    u.pullPendingEvents();
    u.markForDeletion(NOW);
    expect(u.isDeleted).toBe(true);
    const events = u.pullPendingEvents();
    expect(events[0]!.name).toBe('identity.user.marked_for_deletion');
    const snap = u.snapshot();
    expect(snap.purgeAfter).toBeInstanceOf(Date);
    expect(snap.purgeAfter!.getTime() - NOW.getTime()).toBe(30 * 86_400_000);
  });

  it('blocks further mutations after deletion', () => {
    const u = register();
    u.markForDeletion(NOW);
    expect(() => u.linkIdentity(Identity.of({ provider: 'google', externalId: 'g' }), NOW)).toThrow(
      ValidationError,
    );
  });
});

describe('Email', () => {
  it('lowercases and trims', () => {
    expect(Email.of('  Buyer@Example.COM  ').value).toBe('buyer@example.com');
  });
  it('rejects malformed emails', () => {
    expect(() => Email.of('no-at-sign')).toThrow(ValidationError);
    expect(() => Email.of('')).toThrow(ValidationError);
  });
});
