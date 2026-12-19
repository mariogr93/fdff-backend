import { CompetitorProfile } from '../../domain/competitor-profile.model';
import type { ProfileAuditEntry } from './profile.repository';

export const I_COMPETITOR_PROFILE_REPOSITORY =
  'I_COMPETITOR_PROFILE_REPOSITORY';

export interface ICompetitorProfileRepository {
  findByAccountId(accountId: string): Promise<CompetitorProfile | null>;

  /**
   * Inserts or replaces the competitor profile and, when given, writes the
   * audit entry, in one transaction. Throws ProfileRequiredException when the
   * account has no account profile and CoachNotAvailableException when the
   * coach account no longer exists.
   */
  save(
    profile: CompetitorProfile,
    audit: ProfileAuditEntry | null,
  ): Promise<void>;
}
