import { Account } from '../../domain/account.model';
import { CoachProfile } from '../../domain/coach-profile.model';

export const I_COACH_REGISTRATION_REPOSITORY =
  'I_COACH_REGISTRATION_REPOSITORY';

export interface ICoachRegistrationRepository {
  /**
   * Inserts a NEW COACH account and its profile in one transaction: both are
   * stored or neither is. Throws AccountAlreadyExistsException when the email
   * is taken and CoachDisplayNameTakenException when another coach has the
   * same display name ignoring case.
   */
  save(account: Account, profile: CoachProfile): Promise<void>;
}
