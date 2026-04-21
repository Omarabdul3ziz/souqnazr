import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { PasswordCredential, type UserId } from '../../../../domain/identity';
import type { PasswordCredentialRepository } from '../../../../application/identity/ports/password-credential-repository.port';

@Injectable()
export class PostgresPasswordCredentialRepository implements PasswordCredentialRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async save(userId: UserId, credential: PasswordCredential): Promise<void> {
    await this.prisma.passwordCredential.upsert({
      where: { userId: userId.value },
      create: { userId: userId.value, algo: credential.algo, hash: credential.hash },
      update: { algo: credential.algo, hash: credential.hash },
    });
  }

  async findByUserId(userId: UserId): Promise<PasswordCredential | null> {
    const row = await this.prisma.passwordCredential.findUnique({
      where: { userId: userId.value },
    });
    return row ? PasswordCredential.of(row.hash) : null;
  }

  async deleteByUserId(userId: UserId): Promise<void> {
    await this.prisma.passwordCredential.deleteMany({ where: { userId: userId.value } });
  }
}
