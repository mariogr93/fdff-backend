import { Account } from '../../domain/account.model';
import { AccountStatus } from '../../domain/enums/account-status.enum';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import { AccountsQuery } from './accounts-query';

export const I_ACCOUNT_REPOSITORY = 'I_ACCOUNT_REPOSITORY';

export interface AccountsPage {
  rows: Account[];
  /** Total matching the filters, ignoring page and limit. */
  total: number;
}

export interface IAccountRepository {
  findById(id: string): Promise<Account | null>;
  findByEmail(email: string): Promise<Account | null>;
  /** The accounts that exist among `ids`, in no particular order. */
  findByIds(ids: readonly string[]): Promise<Account[]>;
  findByRefreshTokenHash(hash: string): Promise<Account | null>;
  /** The token a rotation just replaced; finding one means it was reused. */
  findByPreviousRefreshTokenHash(hash: string): Promise<Account | null>;
  /**
   * Inserts a NEW account. Throws AccountAlreadyExistsException when the email
   * is taken, including when two requests race past a findByEmail check.
   */
  save(account: Account): Promise<void>;
  update(account: Account): Promise<void>;
  /** Removes the account; rows that reference it follow their ON DELETE rule. */
  delete(id: string): Promise<void>;
  /**
   * Writes only if the stored refresh hash still equals `expectedHash`, and
   * says whether it did. Guards a read-then-write against a concurrent writer
   * (optimistic locking); the domain still decides the new state.
   */
  updateIfRefreshTokenHashIs(
    account: Account,
    expectedHash: string,
  ): Promise<boolean>;
  findMany(query: AccountsQuery): Promise<AccountsPage>;
  /** Every id with this role and status, unpaginated. */
  findIdsByRoleAndStatus(
    role: UserRoles,
    status: AccountStatus,
  ): Promise<string[]>;
  /** How many accounts have this role and status. Used by rules that must not leave a role empty. */
  countByRoleAndStatus(role: UserRoles, status: AccountStatus): Promise<number>;
}
