import { Inject, Injectable } from '@nestjs/common';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import {
  I_ACCOUNT_REPOSITORY,
  type IAccountRepository,
} from '../ports/account.repository.interface';
import type { AccountSummary } from './find-accounts.use-case';

export interface AccountSummariesPage {
  rows: AccountSummary[];
  total: number;
}

/**
 * Exported for other slices: one page of the accounts with a role, in any
 * status, newest first. Email and status only, no credentials.
 */
@Injectable()
export class ListAccountsByRoleUseCase {
  constructor(
    @Inject(I_ACCOUNT_REPOSITORY)
    private readonly accounts: IAccountRepository,
  ) {}

  async execute(
    role: UserRoles,
    page: number,
    limit: number,
  ): Promise<AccountSummariesPage> {
    const { rows, total } = await this.accounts.findMany({ role, page, limit });
    return {
      rows: rows.map((account) => ({
        accountId: account.id,
        email: account.email,
        status: account.status,
      })),
      total,
    };
  }
}
