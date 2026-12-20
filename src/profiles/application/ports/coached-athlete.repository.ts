import { CompetitorProfile } from '../../domain/competitor-profile.model';
import { Profile } from '../../domain/profile.model';
import type { ProfileAuditEntry } from './profile.repository';

export const I_COACHED_ATHLETE_REPOSITORY = 'I_COACHED_ATHLETE_REPOSITORY';

/** An athlete linked to a coach, with the names from the account profile. */
export interface CoachedAthleteRow {
  accountId: string;
  firstName: string;
  lastName: string;
}

export interface ICoachedAthleteRepository {
  /**
   * Inserts the account profile, the competitor profile and the audit entry
   * in one transaction. Throws CedulaAlreadyRegisteredException when the
   * cédula is taken, CoachNotAvailableException when the coach account is
   * gone and ProfileAccountNotFoundException when the athlete account is.
   */
  create(
    profile: Profile,
    competitor: CompetitorProfile,
    audit: ProfileAuditEntry,
  ): Promise<void>;

  /** Athletes whose current coach is `coachAccountId`, by last then first name. */
  listByCoach(coachAccountId: string): Promise<CoachedAthleteRow[]>;
}
