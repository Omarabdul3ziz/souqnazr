import type { IdentityProvider as IdProvEnum, User, UserId } from '../../../domain/identity';
import type { UserRepository } from '../ports/user-repository.port';
import type { PasswordCredentialRepository } from '../ports/password-credential-repository.port';
import { PasswordCredential } from '../../../domain/identity';
import type { PasswordHasher } from '../ports/password-hasher.port';
import type { GuestSessionSnapshot, GuestSessionStore } from '../ports/guest-session-store.port';
import type { SessionPair, SessionPrincipal, SessionStore } from '../ports/session-store.port';
import type {
  ExternalIdentity,
  IdentityProvider,
  IdentityProviderRegistry,
} from '../ports/identity-provider.port';

export class InMemoryUserRepository implements UserRepository {
  readonly byId = new Map<string, User>();
  readonly byEmail = new Map<string, string>();
  readonly bySocial = new Map<string, string>();

  async save(user: User): Promise<void> {
    const snap = user.snapshot();
    this.byId.set(snap.id, user);
    if (snap.primaryEmail) this.byEmail.set(snap.primaryEmail, snap.id);
    for (const i of snap.identities) {
      if (i.provider !== 'password') {
        this.bySocial.set(`${i.provider}:${i.externalId}`, snap.id);
      }
    }
  }
  async findById(id: UserId): Promise<User | null> {
    return this.byId.get(id.value) ?? null;
  }
  async findByEmail(email: string): Promise<User | null> {
    const id = this.byEmail.get(email.toLowerCase());
    return id ? (this.byId.get(id) ?? null) : null;
  }
  async findBySocialIdentity(provider: IdProvEnum, externalId: string): Promise<User | null> {
    const id = this.bySocial.get(`${provider}:${externalId}`);
    return id ? (this.byId.get(id) ?? null) : null;
  }
}

export class InMemoryPasswordCredentialRepository implements PasswordCredentialRepository {
  private readonly store = new Map<string, PasswordCredential>();
  async save(userId: UserId, credential: PasswordCredential): Promise<void> {
    this.store.set(userId.value, credential);
  }
  async findByUserId(userId: UserId): Promise<PasswordCredential | null> {
    return this.store.get(userId.value) ?? null;
  }
  async deleteByUserId(userId: UserId): Promise<void> {
    this.store.delete(userId.value);
  }
}

// Reversible "hasher" for tests — never use outside __testing__.
export class FakePasswordHasher implements PasswordHasher {
  async hash(plaintext: string): Promise<PasswordCredential> {
    return PasswordCredential.of(`fake::${Buffer.from(plaintext).toString('base64')}`);
  }
  async verify(plaintext: string, credential: PasswordCredential): Promise<boolean> {
    return credential.hash === `fake::${Buffer.from(plaintext).toString('base64')}`;
  }
}

export class InMemoryGuestSessionStore implements GuestSessionStore {
  readonly store = new Map<string, GuestSessionSnapshot>();
  constructor(private readonly nextId: () => string = () => `guest-${this.store.size + 1}`) {}
  async issue(): Promise<GuestSessionSnapshot> {
    const snap: GuestSessionSnapshot = {
      id: this.nextId(),
      createdAt: new Date(),
      consumed: false,
    };
    this.store.set(snap.id, snap);
    return snap;
  }
  async get(id: string): Promise<GuestSessionSnapshot | null> {
    return this.store.get(id) ?? null;
  }
  async markConsumed(id: string): Promise<void> {
    const s = this.store.get(id);
    if (s) this.store.set(id, { ...s, consumed: true });
  }
}

export class InMemorySessionStore implements SessionStore {
  private refreshTokens = new Map<string, { userId: string; role: string; family: string }>();
  private families = new Map<string, Set<string>>();
  private counter = 0;

  async issue(user: {
    userId: UserId;
    role: 'buyer' | 'seller' | 'moderator' | 'admin';
  }): Promise<SessionPair> {
    const family = `fam-${++this.counter}`;
    return this.mint({ userId: user.userId.value, role: user.role, family });
  }

  async verifyAccess(accessToken: string): Promise<SessionPrincipal | null> {
    if (!accessToken.startsWith('access::')) return null;
    const [, userId, role] = accessToken.split('::');
    if (!userId || !role) return null;
    return { userId, role: role as SessionPrincipal['role'] };
  }

  async rotate(refreshToken: string): Promise<SessionPair | null> {
    const entry = this.refreshTokens.get(refreshToken);
    if (!entry) {
      // unknown — could be replay of revoked; revoke family defensively
      return null;
    }
    const family = this.families.get(entry.family);
    if (!family || !family.has(refreshToken)) {
      // replay
      this.families.delete(entry.family);
      return null;
    }
    family.delete(refreshToken);
    this.refreshTokens.delete(refreshToken);
    return this.mint({ userId: entry.userId, role: entry.role, family: entry.family });
  }

  async revoke(refreshToken: string): Promise<void> {
    const e = this.refreshTokens.get(refreshToken);
    if (!e) return;
    this.refreshTokens.delete(refreshToken);
    this.families.get(e.family)?.delete(refreshToken);
  }

  async revokeFamilyByUser(userId: UserId): Promise<void> {
    for (const [tok, e] of this.refreshTokens.entries()) {
      if (e.userId === userId.value) {
        this.refreshTokens.delete(tok);
        this.families.get(e.family)?.delete(tok);
      }
    }
  }

  private mint(e: { userId: string; role: string; family: string }): SessionPair {
    const refresh = `refresh::${e.userId}::${Math.random().toString(36).slice(2)}`;
    this.refreshTokens.set(refresh, e);
    const family = this.families.get(e.family) ?? new Set();
    family.add(refresh);
    this.families.set(e.family, family);
    return {
      accessToken: `access::${e.userId}::${e.role}`,
      accessTokenExpiresAt: new Date(Date.now() + 900_000),
      refreshToken: refresh,
      refreshTokenExpiresAt: new Date(Date.now() + 604_800_000),
    };
  }
}

export class StubIdentityProvider implements IdentityProvider {
  constructor(
    readonly id: IdentityProvider['id'],
    private readonly external: ExternalIdentity,
  ) {}
  async startAuthorize(returnUrl: string) {
    return {
      redirectUrl: `https://provider.test/${this.id}?return=${returnUrl}`,
      state: 'st',
      pkceVerifier: 'pk',
    };
  }
  async completeAuthorize(): Promise<ExternalIdentity> {
    return this.external;
  }
}

export class StubIdentityProviderRegistry implements IdentityProviderRegistry {
  private readonly providers = new Map<string, IdentityProvider>();
  register(p: IdentityProvider): void {
    this.providers.set(p.id, p);
  }
  for(id: IdentityProvider['id']): IdentityProvider {
    const p = this.providers.get(id);
    if (!p) throw new Error(`no provider ${id}`);
    return p;
  }
  all(): IdentityProvider[] {
    return Array.from(this.providers.values());
  }
}
