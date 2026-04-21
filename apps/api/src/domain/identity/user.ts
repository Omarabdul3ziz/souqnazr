import { AggregateRoot } from '../shared';
import { ValidationError } from '../../application/shared/errors';
import { UserId } from './user-id';
import { Email } from './email';
import { Identity, type IdentityProvider } from './identity';
import { assertRoleUpgrade, type Role } from './role';
import {
  IdentityLinked,
  UserMarkedForDeletion,
  UserRegistered,
  UserUpgradedToSeller,
} from './events';

export interface UserSnapshot {
  id: string;
  primaryEmail: string | null;
  primaryRole: Role;
  identities: Array<{ provider: IdentityProvider; externalId: string; emailAtLink?: string }>;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  purgeAfter: Date | null;
}

export class User extends AggregateRoot<UserId> {
  private _primaryEmail: Email | null;
  private _primaryRole: Role;
  private _identities: Identity[];
  private _createdAt: Date;
  private _updatedAt: Date;
  private _deletedAt: Date | null;
  private _purgeAfter: Date | null;

  private constructor(params: {
    id: UserId;
    primaryEmail: Email | null;
    primaryRole: Role;
    identities: Identity[];
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
    purgeAfter: Date | null;
  }) {
    super(params.id);
    this._primaryEmail = params.primaryEmail;
    this._primaryRole = params.primaryRole;
    this._identities = params.identities;
    this._createdAt = params.createdAt;
    this._updatedAt = params.updatedAt;
    this._deletedAt = params.deletedAt;
    this._purgeAfter = params.purgeAfter;
  }

  static register(params: {
    id: UserId;
    primaryEmail: Email | null;
    primaryRole: Role;
    firstIdentity: Identity;
    now: Date;
  }): User {
    if (params.primaryRole === 'admin') {
      throw new ValidationError(
        'admin users cannot be created via register(); use admin provisioning',
      );
    }
    const user = new User({
      id: params.id,
      primaryEmail: params.primaryEmail,
      primaryRole: params.primaryRole,
      identities: [params.firstIdentity],
      createdAt: params.now,
      updatedAt: params.now,
      deletedAt: null,
      purgeAfter: null,
    });
    user.recordEvent(new UserRegistered(user.id, user._primaryRole, params.now));
    user.recordEvent(
      new IdentityLinked(
        user.id,
        params.firstIdentity.provider,
        params.firstIdentity.externalId,
        params.now,
      ),
    );
    return user;
  }

  static rehydrate(snapshot: UserSnapshot): User {
    return new User({
      id: UserId.of(snapshot.id),
      primaryEmail: snapshot.primaryEmail ? Email.of(snapshot.primaryEmail) : null,
      primaryRole: snapshot.primaryRole,
      identities: snapshot.identities.map((i) => Identity.of(i)),
      createdAt: snapshot.createdAt,
      updatedAt: snapshot.updatedAt,
      deletedAt: snapshot.deletedAt,
      purgeAfter: snapshot.purgeAfter,
    });
  }

  linkIdentity(identity: Identity, now: Date): void {
    this.assertNotDeleted();
    if (this._identities.some((i) => i.sameAs(identity))) return;
    this._identities.push(identity);
    this._updatedAt = now;
    this.recordEvent(new IdentityLinked(this.id, identity.provider, identity.externalId, now));
  }

  upgradeToSeller(now: Date): void {
    this.assertNotDeleted();
    if (this._primaryRole === 'seller') return;
    assertRoleUpgrade(this._primaryRole, 'seller');
    this._primaryRole = 'seller';
    this._updatedAt = now;
    this.recordEvent(new UserUpgradedToSeller(this.id, now));
  }

  markForDeletion(now: Date, graceDays = 30): void {
    if (this._deletedAt) return;
    this._deletedAt = now;
    this._purgeAfter = new Date(now.getTime() + graceDays * 86_400_000);
    this._updatedAt = now;
    this.recordEvent(new UserMarkedForDeletion(this.id, this._purgeAfter, now));
  }

  private assertNotDeleted(): void {
    if (this._deletedAt) {
      throw new ValidationError(`user ${this.id.value} is marked for deletion`);
    }
  }

  get primaryRole(): Role {
    return this._primaryRole;
  }
  get primaryEmail(): Email | null {
    return this._primaryEmail;
  }
  get isDeleted(): boolean {
    return this._deletedAt !== null;
  }
  get identities(): readonly Identity[] {
    return this._identities;
  }

  findIdentity(provider: IdentityProvider, externalId: string): Identity | null {
    return (
      this._identities.find((i) => i.provider === provider && i.externalId === externalId) ?? null
    );
  }

  snapshot(): UserSnapshot {
    return {
      id: this.id.value,
      primaryEmail: this._primaryEmail?.value ?? null,
      primaryRole: this._primaryRole,
      identities: this._identities.map((i) => ({
        provider: i.provider,
        externalId: i.externalId,
        ...(i.emailAtLink !== undefined ? { emailAtLink: i.emailAtLink } : {}),
      })),
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
      deletedAt: this._deletedAt,
      purgeAfter: this._purgeAfter,
    };
  }
}
