import { randomBytes } from 'crypto';
import { Account } from '../domain/account.model';
import { AccountStatus } from '../domain/enums/account-status.enum';
import { UserRoles } from '../domain/enums/user-roles.enums';
import type { IPasswordHasherPort } from './ports/password-hasher.port';
import type { ITemporaryPasswordGeneratorPort } from './ports/temporary-password-generator.port';

export interface ProvisionedAccount {
  account: Account;
  /** Shown once to whoever created the account. Never stored in plain text or logged. */
  temporaryPassword: string;
}

/**
 * The one rule for accounts created on someone's behalf (by an admin, or by a
 * coach for an athlete). The account starts ACTIVE with a temporary password
 * that never expires and works for one sign-in, which opens the restricted
 * session. The real password is random and never shown, so only the temporary
 * one can open the account until it is changed. Does not save the account.
 */
export async function provisionAccount(
  identity: { id: string; email: string; role: UserRoles },
  hasher: IPasswordHasherPort,
  generator: ITemporaryPasswordGeneratorPort,
): Promise<ProvisionedAccount> {
  const temporaryPassword = generator.generate();
  const [passwordHash, temporaryHash] = await Promise.all([
    hasher.hash(randomBytes(32).toString('base64url')),
    hasher.hash(temporaryPassword),
  ]);

  const account = new Account(
    identity.id,
    identity.email,
    passwordHash,
    identity.role,
    AccountStatus.ACTIVE,
  ).withTemporaryPassword(temporaryHash, null);

  return { account, temporaryPassword };
}
