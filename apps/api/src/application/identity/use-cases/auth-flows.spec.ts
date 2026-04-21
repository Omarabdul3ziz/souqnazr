import { describe, expect, it } from 'vitest';
import { ConflictError, ForbiddenError, ValidationError } from '../../shared/errors';
import {
  FakePasswordHasher,
  InMemoryGuestSessionStore,
  InMemoryPasswordCredentialRepository,
  InMemorySessionStore,
  InMemoryUserRepository,
  StubIdentityProvider,
  StubIdentityProviderRegistry,
} from '../__testing__/fakes';
import {
  FixedClock,
  RecordingEventBus,
  SequenceIdGenerator,
} from '../../catalog/__testing__/fakes';
import { RegisterWithEmailUseCase } from './register-with-email.use-case';
import { SignInWithEmailUseCase } from './sign-in-with-email.use-case';
import { RefreshSessionUseCase } from './refresh-session.use-case';
import { CompleteSocialSignInUseCase } from './complete-social-sign-in.use-case';
import { MergeGuestSessionUseCase } from './merge-guest-session.use-case';
import type { GuestDataOwner } from '../ports/guest-data-owner.port';

function subject() {
  const users = new InMemoryUserRepository();
  const creds = new InMemoryPasswordCredentialRepository();
  const hasher = new FakePasswordHasher();
  const sessions = new InMemorySessionStore();
  const guests = new InMemoryGuestSessionStore();
  const clock = new FixedClock(new Date('2026-04-21T10:00:00Z'));
  const ids = new SequenceIdGenerator();
  const bus = new RecordingEventBus();

  const reassignments: Array<{ guestId: string; userId: string; name: string }> = [];
  const guestOwner: GuestDataOwner = {
    name: 'test.catalog',
    async reassignOwner(guestId, userId) {
      reassignments.push({ guestId, userId, name: 'test.catalog' });
    },
  };
  const merge = new MergeGuestSessionUseCase(guests, [guestOwner]);

  const register = new RegisterWithEmailUseCase(
    users,
    creds,
    hasher,
    sessions,
    clock,
    ids,
    bus,
    merge,
  );
  const signIn = new SignInWithEmailUseCase(users, creds, hasher, sessions, merge);
  const refresh = new RefreshSessionUseCase(sessions);

  const registry = new StubIdentityProviderRegistry();
  registry.register(
    new StubIdentityProvider('google', {
      provider: 'google',
      externalId: 'google-abc',
      email: 'buyer@gmail.com',
      emailVerified: true,
    }),
  );
  const social = new CompleteSocialSignInUseCase(registry, users, sessions, clock, ids, bus, merge);

  return { register, signIn, refresh, social, users, bus, guests, reassignments };
}

describe('RegisterWithEmail', () => {
  it('registers a seller and returns a session', async () => {
    const s = subject();
    const out = await s.register.execute({
      email: 'seller@shop.eg',
      password: 'supersecret123',
      intendedRole: 'seller',
    });
    expect(out.role).toBe('seller');
    expect(out.session.accessToken).toMatch(/^access::/);
    expect(s.bus.published.map((e) => e.name)).toContain('identity.user.registered');
  });

  it('rejects a short password', async () => {
    const s = subject();
    await expect(
      s.register.execute({
        email: 'a@b.com',
        password: 'short',
        intendedRole: 'seller',
      }),
    ).rejects.toThrow(ValidationError);
  });

  it('rejects duplicate email', async () => {
    const s = subject();
    await s.register.execute({
      email: 'dup@shop.eg',
      password: 'supersecret123',
      intendedRole: 'seller',
    });
    await expect(
      s.register.execute({
        email: 'dup@shop.eg',
        password: 'supersecret123',
        intendedRole: 'seller',
      }),
    ).rejects.toThrow(ConflictError);
  });
});

describe('SignInWithEmail', () => {
  it('signs in with correct credentials and merges guest session', async () => {
    const s = subject();
    await s.register.execute({
      email: 'seller@shop.eg',
      password: 'supersecret123',
      intendedRole: 'seller',
    });
    const guest = await s.guests.issue();
    const out = await s.signIn.execute({
      email: 'seller@shop.eg',
      password: 'supersecret123',
      guestId: guest.id,
    });
    expect(out.role).toBe('seller');
    expect(s.reassignments).toHaveLength(1);
    expect((await s.guests.get(guest.id))?.consumed).toBe(true);
  });

  it('rejects wrong password with uniform forbidden', async () => {
    const s = subject();
    await s.register.execute({
      email: 'seller@shop.eg',
      password: 'supersecret123',
      intendedRole: 'seller',
    });
    await expect(
      s.signIn.execute({ email: 'seller@shop.eg', password: 'wrongwrong123' }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('returns forbidden for unknown email (no enumeration)', async () => {
    const s = subject();
    await expect(
      s.signIn.execute({ email: 'missing@shop.eg', password: 'supersecret123' }),
    ).rejects.toThrow(ForbiddenError);
  });
});

describe('RefreshSession', () => {
  it('rotates a valid refresh token', async () => {
    const s = subject();
    const reg = await s.register.execute({
      email: 'seller@shop.eg',
      password: 'supersecret123',
      intendedRole: 'seller',
    });
    const rotated = await s.refresh.execute({ refreshToken: reg.session.refreshToken });
    expect(rotated.refreshToken).not.toBe(reg.session.refreshToken);
  });

  it('rejects replay and revokes the family', async () => {
    const s = subject();
    const reg = await s.register.execute({
      email: 'seller@shop.eg',
      password: 'supersecret123',
      intendedRole: 'seller',
    });
    await s.refresh.execute({ refreshToken: reg.session.refreshToken });
    // replay the original
    await expect(s.refresh.execute({ refreshToken: reg.session.refreshToken })).rejects.toThrow(
      ForbiddenError,
    );
  });
});

describe('CompleteSocialSignIn', () => {
  it('creates a new buyer on first Google sign-in', async () => {
    const s = subject();
    const out = await s.social.execute({
      provider: 'google',
      code: 'x',
      pkceVerifier: 'y',
      state: 'z',
    });
    expect(out.isNewUser).toBe(true);
    expect(out.role).toBe('buyer');
  });

  it('re-uses an existing user on second Google sign-in', async () => {
    const s = subject();
    const first = await s.social.execute({
      provider: 'google',
      code: 'x',
      pkceVerifier: 'y',
      state: 'z',
    });
    const second = await s.social.execute({
      provider: 'google',
      code: 'x',
      pkceVerifier: 'y',
      state: 'z',
    });
    expect(second.isNewUser).toBe(false);
    expect(second.userId).toBe(first.userId);
  });

  it('links the Google identity onto an existing password account with matching verified email', async () => {
    const s = subject();
    await s.register.execute({
      email: 'buyer@gmail.com',
      password: 'supersecret123',
      intendedRole: 'seller',
    });
    const out = await s.social.execute({
      provider: 'google',
      code: 'x',
      pkceVerifier: 'y',
      state: 'z',
    });
    expect(out.isNewUser).toBe(false);
    const user = await s.users.findByEmail('buyer@gmail.com');
    expect(user!.identities).toHaveLength(2);
  });
});
