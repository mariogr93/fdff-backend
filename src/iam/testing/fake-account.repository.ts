import {
  AccountsPage,
  IAccountRepository,
} from '../application/ports/account.repository.interface';
import { AccountsQuery } from '../application/ports/accounts-query';
import { Account } from '../domain/account.model';
import { AccountStatus } from '../domain/enums/account-status.enum';
import { UserRoles } from '../domain/enums/user-roles.enums';
import { AccountAlreadyExistsException } from '../domain/exceptions/account-already-exists.exception';

/**
 * In-memory IAccountRepository for use-case tests. Insertion-ordered: findMany
 * cannot honour sortOrder because the domain Account carries no createdAt.
 */
export class FakeAccountRepository implements IAccountRepository {
  private readonly accounts = new Map<string, Account>();

  constructor(seed: Account[] = []) {
    for (const account of seed) {
      this.accounts.set(account.id, account);
    }
  }

  findById(id: string): Promise<Account | null> {
    return Promise.resolve(this.accounts.get(id) ?? null);
  }

  findByEmail(email: string): Promise<Account | null> {
    return Promise.resolve(this.list().find((a) => a.email === email) ?? null);
  }

  findByIds(ids: readonly string[]): Promise<Account[]> {
    return Promise.resolve(this.list().filter((a) => ids.includes(a.id)));
  }

  findByRefreshTokenHash(hash: string): Promise<Account | null> {
    return Promise.resolve(
      this.list().find((a) => a.refreshTokenHash === hash) ?? null,
    );
  }

  findByPreviousRefreshTokenHash(hash: string): Promise<Account | null> {
    return Promise.resolve(
      this.list().find((a) => a.previousRefreshTokenHash === hash) ?? null,
    );
  }

  save(account: Account): Promise<void> {
    if (this.list().some((a) => a.email === account.email)) {
      return Promise.reject(new AccountAlreadyExistsException(account.email));
    }
    this.accounts.set(account.id, account);
    return Promise.resolve();
  }

  update(account: Account): Promise<void> {
    this.accounts.set(account.id, account);
    return Promise.resolve();
  }

  delete(id: string): Promise<void> {
    this.accounts.delete(id);
    return Promise.resolve();
  }

  updateIfRefreshTokenHashIs(
    account: Account,
    expectedHash: string,
  ): Promise<boolean> {
    const stored = this.accounts.get(account.id);
    if (!stored || stored.refreshTokenHash !== expectedHash) {
      return Promise.resolve(false);
    }
    this.accounts.set(account.id, account);
    return Promise.resolve(true);
  }

  findMany(query: AccountsQuery): Promise<AccountsPage> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const offset = (page - 1) * limit;

    const matches = this.list().filter((account) => {
      if (query.email && !account.email.includes(query.email)) return false;
      if (query.role && account.role !== query.role) return false;
      if (query.status && account.status !== query.status) return false;
      return true;
    });

    return Promise.resolve({
      rows: matches.slice(offset, offset + limit),
      total: matches.length,
    });
  }

  findIdsByRoleAndStatus(
    role: UserRoles,
    status: AccountStatus,
  ): Promise<string[]> {
    return Promise.resolve(
      this.list()
        .filter((a) => a.role === role && a.status === status)
        .map((a) => a.id),
    );
  }

  countByRoleAndStatus(
    role: UserRoles,
    status: AccountStatus,
  ): Promise<number> {
    return Promise.resolve(
      this.list().filter((a) => a.role === role && a.status === status).length,
    );
  }

  private list(): Account[] {
    return [...this.accounts.values()];
  }
}
