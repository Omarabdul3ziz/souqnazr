import { ValidationError } from '../../application/shared/errors';

export const ROLES = ['buyer', 'seller', 'moderator', 'admin'] as const;
export type Role = (typeof ROLES)[number];

const ALLOWED_UPGRADES: Record<Role, Role[]> = {
  buyer: ['seller'],
  seller: [],
  moderator: [],
  admin: [],
};

export function assertRoleUpgrade(from: Role, to: Role): void {
  if (from === to) return;
  if (!ALLOWED_UPGRADES[from].includes(to)) {
    throw new ValidationError(`role upgrade from ${from} to ${to} is not allowed`);
  }
}
