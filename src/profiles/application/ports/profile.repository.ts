import { Cedula } from '../../domain/cedula';
import { Profile } from '../../domain/profile.model';

export const I_PROFILE_REPOSITORY = 'I_PROFILE_REPOSITORY';

/** Who changed which fields of whose profile. Values are never recorded. */
export interface ProfileAuditEntry {
  actorAccountId: string;
  targetAccountId: string;
  changedFields: string[];
}

export interface IProfileRepository {
  findByAccountId(accountId: string): Promise<Profile | null>;

  /** Whether any account already has this cédula. */
  isCedulaTaken(cedula: Cedula): Promise<boolean>;

  /**
   * Inserts or replaces the profile and, when given, writes the audit entry,
   * in one transaction: both are stored or neither is. Throws
   * CedulaAlreadyRegisteredException when another account has the cédula and
   * ProfileAccountNotFoundException when no account has `profile.accountId`.
   */
  save(profile: Profile, audit: ProfileAuditEntry | null): Promise<void>;
}
