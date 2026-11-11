import { Account } from '../../domain/account.model';
import { AccountOrmEntity } from './account.orm-entity';

/** Shared by every repository that reads or writes the accounts table. */
export function toAccountDomain(row: AccountOrmEntity): Account {
  return new Account(
    row.id,
    row.email,
    row.passwordHash,
    row.role,
    row.status,
    row.failedLoginAttempts,
    row.lockedUntil,
    row.refreshTokenHash,
    row.refreshTokenExpiresAt,
    row.previousRefreshTokenHash,
    row.tokenVersion,
    row.mustChangePassword,
    row.temporaryPasswordHash,
    row.temporaryPasswordExpiresAt,
    row.temporaryPasswordUsedAt,
  );
}

export function toAccountOrm(account: Account): AccountOrmEntity {
  const row = new AccountOrmEntity();
  row.id = account.id;
  row.email = account.email;
  row.passwordHash = account.passwordHash;
  row.role = account.role;
  row.status = account.status;
  row.failedLoginAttempts = account.failedLoginAttempts;
  row.lockedUntil = account.lockedUntil;
  row.refreshTokenHash = account.refreshTokenHash;
  row.refreshTokenExpiresAt = account.refreshTokenExpiresAt;
  row.previousRefreshTokenHash = account.previousRefreshTokenHash;
  row.tokenVersion = account.tokenVersion;
  row.mustChangePassword = account.mustChangePassword;
  row.temporaryPasswordHash = account.temporaryPasswordHash;
  row.temporaryPasswordExpiresAt = account.temporaryPasswordExpiresAt;
  row.temporaryPasswordUsedAt = account.temporaryPasswordUsedAt;
  return row;
}
