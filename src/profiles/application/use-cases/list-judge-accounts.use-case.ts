import { Inject, Injectable } from '@nestjs/common';
import { AccountStatus } from '../../../iam/domain/enums/account-status.enum';
import {
  I_ACCOUNT_DIRECTORY,
  type IAccountDirectory,
} from '../ports/account-directory';
import {
  I_JUDGE_PROFILE_REPOSITORY,
  type IJudgeProfileRepository,
} from '../ports/judge-profile.repository';

export interface JudgeAccount {
  accountId: string;
  email: string;
  status: AccountStatus;
  /** Null until the judge completes the account profile. */
  firstName: string | null;
  lastName: string | null;
  hasJudgeData: boolean;
  showInPublicDirectory: boolean;
  hiddenByAdmin: boolean;
}

export interface JudgeAccountsPage {
  data: JudgeAccount[];
  total: number;
  page: number;
  limit: number;
}

/** The admin's judge table: every judge account, with its directory state. */
@Injectable()
export class ListJudgeAccountsUseCase {
  constructor(
    @Inject(I_JUDGE_PROFILE_REPOSITORY)
    private readonly judges: IJudgeProfileRepository,
    @Inject(I_ACCOUNT_DIRECTORY)
    private readonly directory: IAccountDirectory,
  ) {}

  async execute(query: {
    page: number;
    limit: number;
  }): Promise<JudgeAccountsPage> {
    const { rows, total } = await this.directory.listJudgeAccounts(
      query.page,
      query.limit,
    );
    const statuses = await this.judges.findDirectoryStatus(
      rows.map((account) => account.accountId),
    );
    const byId = new Map(statuses.map((status) => [status.accountId, status]));

    return {
      data: rows.map((account) => {
        const status = byId.get(account.accountId);
        return {
          accountId: account.accountId,
          email: account.email,
          status: account.status,
          firstName: status?.firstName ?? null,
          lastName: status?.lastName ?? null,
          hasJudgeData: status?.hasJudgeData ?? false,
          showInPublicDirectory: status?.showInPublicDirectory ?? false,
          hiddenByAdmin: status?.hiddenByAdmin ?? false,
        };
      }),
      total,
      page: query.page,
      limit: query.limit,
    };
  }
}
