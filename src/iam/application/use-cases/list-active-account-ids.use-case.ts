import { Inject, Injectable } from '@nestjs/common';
import { AccountStatus } from '../../domain/enums/account-status.enum';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import {
  I_ACCOUNT_REPOSITORY,
  type IAccountRepository,
} from '../ports/account.repository.interface';

/** Exported for other slices: the ids of the ACTIVE accounts with a role. */
@Injectable()
export class ListActiveAccountIdsUseCase {
  constructor(
    @Inject(I_ACCOUNT_REPOSITORY)
    private readonly accounts: IAccountRepository,
  ) {}

  execute(role: UserRoles): Promise<string[]> {
    return this.accounts.findIdsByRoleAndStatus(role, AccountStatus.ACTIVE);
  }
}
