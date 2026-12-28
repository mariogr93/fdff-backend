import { AccountStatus } from '../../iam/domain/enums/account-status.enum';
import { UserRoles } from '../../iam/domain/enums/user-roles.enums';
import { AccountAlreadyExistsException } from '../../iam/domain/exceptions/account-already-exists.exception';
import {
  AccountInfo,
  CoachInfo,
  IAccountDirectory,
  ProvisionedAthleteInfo,
} from '../application/ports/account-directory';

/** In-memory IAccountDirectory. Provisioned athletes are added to `roles` and `accounts`. */
export class FakeAccountDirectory implements IAccountDirectory {
  readonly accounts: AccountInfo[] = [];
  readonly discarded: string[] = [];
  temporaryPassword = 'Fdff$Tigre4827';

  constructor(
    private readonly roles = new Map<string, UserRoles>(),
    private readonly coaches: CoachInfo[] = [],
  ) {}

  findRole(accountId: string): Promise<UserRoles | null> {
    return Promise.resolve(this.roles.get(accountId) ?? null);
  }

  findCoach(accountId: string): Promise<CoachInfo | null> {
    return Promise.resolve(
      this.coaches.find((coach) => coach.accountId === accountId) ?? null,
    );
  }

  listActiveJudgeIds(): Promise<string[]> {
    return Promise.resolve(
      this.judges()
        .filter((account) => account.status === AccountStatus.ACTIVE)
        .map((account) => account.accountId),
    );
  }

  listJudgeAccounts(
    page: number,
    limit: number,
  ): Promise<{ rows: AccountInfo[]; total: number }> {
    const judges = this.judges();
    return Promise.resolve({
      rows: judges.slice((page - 1) * limit, page * limit),
      total: judges.length,
    });
  }

  private judges(): AccountInfo[] {
    return this.accounts.filter(
      (account) => this.roles.get(account.accountId) === UserRoles.JUDGE,
    );
  }

  findAccounts(ids: readonly string[]): Promise<AccountInfo[]> {
    return Promise.resolve(
      this.accounts.filter((account) => ids.includes(account.accountId)),
    );
  }

  provisionAthlete(
    accountId: string,
    email: string,
  ): Promise<ProvisionedAthleteInfo> {
    const normalized = email.trim().toLowerCase();
    if (this.accounts.some((account) => account.email === normalized)) {
      return Promise.reject(new AccountAlreadyExistsException(normalized));
    }
    this.roles.set(accountId, UserRoles.ATHLETE);
    this.accounts.push({
      accountId,
      email: normalized,
      status: AccountStatus.ACTIVE,
    });
    return Promise.resolve({
      accountId,
      email: normalized,
      temporaryPassword: this.temporaryPassword,
    });
  }

  discardProvisionedAccount(accountId: string): Promise<void> {
    this.discarded.push(accountId);
    this.roles.delete(accountId);
    const index = this.accounts.findIndex(
      (account) => account.accountId === accountId,
    );
    if (index >= 0) this.accounts.splice(index, 1);
    return Promise.resolve();
  }
}
