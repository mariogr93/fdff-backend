import { ICoachRegistrationRepository } from '../application/ports/coach-registration.repository';
import { Account } from '../domain/account.model';
import { CoachProfile } from '../domain/coach-profile.model';
import { CoachDisplayNameTakenException } from '../domain/exceptions/coach-display-name-taken.exception';
import { FakeAccountRepository } from './fake-account.repository';

/**
 * In-memory ICoachRegistrationRepository. Accounts go into the given
 * FakeAccountRepository, so a use case reading accounts sees the coach.
 */
export class FakeCoachRegistrationRepository implements ICoachRegistrationRepository {
  readonly profiles = new Map<string, CoachProfile>();

  constructor(readonly accounts = new FakeAccountRepository()) {}

  async save(account: Account, profile: CoachProfile): Promise<void> {
    const name = profile.displayName.toLowerCase();
    if (
      [...this.profiles.values()].some(
        (p) => p.displayName.toLowerCase() === name,
      )
    ) {
      throw new CoachDisplayNameTakenException();
    }
    // Rejects a taken email before the profile is stored, like the transaction.
    await this.accounts.save(account);
    this.profiles.set(profile.accountId, profile);
  }
}
