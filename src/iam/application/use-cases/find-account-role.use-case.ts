import { Inject, Injectable } from '@nestjs/common';
import { UserRoles } from '../../domain/enums/user-roles.enums';
import {
  I_ACCOUNT_REPOSITORY,
  type IAccountRepository,
} from '../ports/account.repository.interface';

/** Exported for other slices that must know what an account is (null: no such account). */
@Injectable()
export class FindAccountRoleUseCase {
  constructor(
    @Inject(I_ACCOUNT_REPOSITORY)
    private readonly accounts: IAccountRepository,
  ) {}

  async execute(accountId: string): Promise<UserRoles | null> {
    return (await this.accounts.findById(accountId))?.role ?? null;
  }
}
