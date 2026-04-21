import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { NotFoundError } from '../../shared/errors';
import { UserId, type UserSnapshot } from '../../../domain/identity';
import type { UserRepository } from '../ports/user-repository.port';
import { USER_REPOSITORY } from '../tokens';

export interface ExportMyDataInput {
  userId: string;
}

export interface ExportMyDataOutput {
  exportedAt: Date;
  user: UserSnapshot;
  orders: unknown[]; // placeholder until orders context exists
  productEvents: unknown[]; // placeholder until analytics context exposes reads
}

@Injectable()
export class ExportMyDataUseCase implements UseCase<ExportMyDataInput, ExportMyDataOutput> {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  async execute(input: ExportMyDataInput): Promise<ExportMyDataOutput> {
    const user = await this.users.findById(UserId.of(input.userId));
    if (!user) throw new NotFoundError('user not found');
    return {
      exportedAt: new Date(),
      user: user.snapshot(),
      orders: [],
      productEvents: [],
    };
  }
}
