import { Inject, Injectable } from '@nestjs/common';
import { AccountStatus } from '../../domain/enums/account-status.enum';
import {
  I_ACCOUNT_REPOSITORY,
  type IAccountRepository,
} from '../ports/account.repository.interface';

export interface AccountSummary {
  accountId: string;
  email: string;
  status: AccountStatus;
}

/** Exported for other slices: email and status of the given accounts, no credentials. */
@Injectable()
export class FindAccountsUseCase {
  constructor(
    @Inject(I_ACCOUNT_REPOSITORY)
    private readonly accountRepo: IAccountRepository,
  ) {}

  async execute(ids: readonly string[]): Promise<AccountSummary[]> {
    const accounts = await this.accountRepo.findByIds(ids);
    return accounts.map((account) => ({
      accountId: account.id,
      email: account.email,
      status: account.status,
    }));
  }
}
