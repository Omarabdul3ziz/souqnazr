export { User, type UserSnapshot } from './user';
export { UserId } from './user-id';
export { Email } from './email';
export { Identity, IDENTITY_PROVIDERS, type IdentityProvider } from './identity';
export { PasswordCredential } from './password-credential';
export { ROLES, assertRoleUpgrade, type Role } from './role';
export {
  UserRegistered,
  IdentityLinked,
  UserUpgradedToSeller,
  UserMarkedForDeletion,
} from './events';
