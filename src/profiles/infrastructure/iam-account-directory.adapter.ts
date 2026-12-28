import { Injectable } from '@nestjs/common';
import { DiscardProvisionedAccountUseCase } from '../../iam/application/use-cases/discard-provisioned-account.use-case';
import { FindAccountsUseCase } from '../../iam/application/use-cases/find-accounts.use-case';
import { ProvisionAthleteUseCase } from '../../iam/application/use-cases/provision-athlete.use-case';
import { FindAccountRoleUseCase } from '../../iam/application/use-cases/find-account-role.use-case';
import { FindCoachUseCase } from '../../iam/application/use-cases/find-coach.use-case';
import { ListAccountsByRoleUseCase } from '../../iam/application/use-cases/list-accounts-by-role.use-case';
import { ListActiveAccountIdsUseCase } from '../../iam/application/use-cases/list-active-account-ids.use-case';
import { UserRoles } from '../../iam/domain/enums/user-roles.enums';
import {
  AccountInfo,
  CoachInfo,
  IAccountDirectory,
  ProvisionedAthleteInfo,
} from '../application/ports/account-directory';

/** Answers the profiles slice's questions through IAM's exported use cases. */
@Injectable()
export class IamAccountDirectory implements IAccountDirectory {
  constructor(
    private readonly findAccountRole: FindAccountRoleUseCase,
    private readonly findCoachUseCase: FindCoachUseCase,
    private readonly findAccountsUseCase: FindAccountsUseCase,
    private readonly provisionAthleteUseCase: ProvisionAthleteUseCase,
    private readonly discardUseCase: DiscardProvisionedAccountUseCase,
    private readonly activeIdsUseCase: ListActiveAccountIdsUseCase,
    private readonly byRoleUseCase: ListAccountsByRoleUseCase,
  ) {}

  listActiveJudgeIds(): Promise<string[]> {
    return this.activeIdsUseCase.execute(UserRoles.JUDGE);
  }

  listJudgeAccounts(
    page: number,
    limit: number,
  ): Promise<{ rows: AccountInfo[]; total: number }> {
    return this.byRoleUseCase.execute(UserRoles.JUDGE, page, limit);
  }

  findRole(accountId: string): Promise<UserRoles | null> {
    return this.findAccountRole.execute(accountId);
  }

  findCoach(accountId: string): Promise<CoachInfo | null> {
    return this.findCoachUseCase.execute(accountId);
  }

  findAccounts(ids: readonly string[]): Promise<AccountInfo[]> {
    return this.findAccountsUseCase.execute(ids);
  }

  provisionAthlete(
    accountId: string,
    email: string,
  ): Promise<ProvisionedAthleteInfo> {
    return this.provisionAthleteUseCase.execute({ accountId, email });
  }

  async discardProvisionedAccount(accountId: string): Promise<void> {
    await this.discardUseCase.execute(accountId);
  }
}
