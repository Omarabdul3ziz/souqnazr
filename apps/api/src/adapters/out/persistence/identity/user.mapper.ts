import type { User as PrismaUser, UserIdentity as PrismaIdentity } from '@prisma/client';
import { User, type IdentityProvider, type Role } from '../../../../domain/identity';

export interface UserRow {
  user: PrismaUser;
  identities: PrismaIdentity[];
}

export function toDomain(row: UserRow): User {
  return User.rehydrate({
    id: row.user.id,
    primaryEmail: row.user.primaryEmail,
    primaryRole: row.user.primaryRole as Role,
    identities: row.identities.map((i) => ({
      provider: i.provider as IdentityProvider,
      externalId: i.externalId,
      ...(i.emailAtLink ? { emailAtLink: i.emailAtLink } : {}),
    })),
    createdAt: row.user.createdAt,
    updatedAt: row.user.updatedAt,
    deletedAt: row.user.deletedAt,
    purgeAfter: row.user.purgeAfter,
  });
}
