import { Inject, Injectable } from '@nestjs/common';
import {
  I_ACCOUNT_REPOSITORY,
  type IAccountRepository,
} from '../ports/account.repository.interface';

/**
 * Exported for the profiles slice: undoes ProvisionAthleteUseCase when the
 * athlete's profile could not be stored. Deletes only an account that never
 * signed in, so it can never remove an account someone is using. Says whether
 * it deleted.
 */
@Injectable()
export class DiscardProvisionedAccountUseCase {
  constructor(
    @Inject(I_ACCOUNT_REPOSITORY)
    private readonly accountRepo: IAccountRepository,
  ) {}

  async execute(accountId: string): Promise<boolean> {
    const account = await this.accountRepo.findById(accountId);
    if (!account || !account.hasNeverSignedIn()) return false;
    await this.accountRepo.delete(accountId);
    return true;
  }
}
