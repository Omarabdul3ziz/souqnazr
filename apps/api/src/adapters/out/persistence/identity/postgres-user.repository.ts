import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { UserRepository } from '../../../../application/identity/ports/user-repository.port';
import type { IdentityProvider, User, UserId } from '../../../../domain/identity';
import { toDomain } from './user.mapper';

@Injectable()
export class PostgresUserRepository implements UserRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async save(user: User): Promise<void> {
    const snap = user.snapshot();
    await this.prisma.$transaction(async (tx) => {
      await tx.user.upsert({
        where: { id: snap.id },
        create: {
          id: snap.id,
          primaryEmail: snap.primaryEmail,
          primaryRole: snap.primaryRole,
          deletedAt: snap.deletedAt,
          purgeAfter: snap.purgeAfter,
        },
        update: {
          primaryEmail: snap.primaryEmail,
          primaryRole: snap.primaryRole,
          deletedAt: snap.deletedAt,
          purgeAfter: snap.purgeAfter,
        },
      });
      // identities: upsert each; do NOT delete omitted rows (unlink is explicit).
      for (const id of snap.identities) {
        await tx.userIdentity.upsert({
          where: { provider_externalId: { provider: id.provider, externalId: id.externalId } },
          create: {
            userId: snap.id,
            provider: id.provider,
            externalId: id.externalId,
            emailAtLink: id.emailAtLink ?? null,
          },
          update: { emailAtLink: id.emailAtLink ?? null },
        });
      }
    });
  }

  async findById(id: UserId): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: id.value },
      include: { identities: true },
    });
    return user ? toDomain({ user, identities: user.identities }) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: { primaryEmail: email.toLowerCase() },
      include: { identities: true },
    });
    return user ? toDomain({ user, identities: user.identities }) : null;
  }

  async findBySocialIdentity(provider: IdentityProvider, externalId: string): Promise<User | null> {
    const identity = await this.prisma.userIdentity.findUnique({
      where: { provider_externalId: { provider, externalId } },
      include: { user: { include: { identities: true } } },
    });
    if (!identity) return null;
    return toDomain({ user: identity.user, identities: identity.user.identities });
  }
}
