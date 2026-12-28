import { JudgeProfile } from '../../domain/judge-profile.model';
import type { ProfileAuditEntry } from './profile.repository';

export const I_JUDGE_PROFILE_REPOSITORY = 'I_JUDGE_PROFILE_REPOSITORY';

export interface JudgeProfileRecord {
  judge: JudgeProfile;
  slug: string;
  /** An administrator's block: the judge sees it and cannot lift it. */
  hiddenByAdmin: boolean;
}

/** Everything the public may know about a judge. Never add personal data. */
export interface PublicJudge {
  slug: string;
  firstName: string;
  lastName: string;
  judgeSinceYear: number | null;
  bio: string | null;
}

export interface JudgeDirectoryStatus {
  accountId: string;
  firstName: string;
  lastName: string;
  hasJudgeData: boolean;
  showInPublicDirectory: boolean;
  hiddenByAdmin: boolean;
}

export interface IJudgeProfileRepository {
  findByAccountId(accountId: string): Promise<JudgeProfileRecord | null>;

  /**
   * Inserts or replaces the judge's own data; never writes the admin's block.
   * Throws JudgeNameTakenException when another judge has the slug and
   * ProfileRequiredException when there is no account profile.
   */
  save(judge: JudgeProfile, slug: string): Promise<void>;

  /** Sets or lifts the admin's block and writes the audit entry, in one transaction. */
  setHidden(
    accountId: string,
    hidden: boolean,
    audit: ProfileAuditEntry,
  ): Promise<void>;

  /**
   * One page of the judges among `accountIds` who opted in and are not hidden,
   * by last name, then first name.
   */
  listPublic(
    accountIds: readonly string[],
    page: number,
    limit: number,
  ): Promise<{ rows: PublicJudge[]; total: number }>;

  /** An opted-in, not hidden judge. The caller checks the account is ACTIVE. */
  findPublicBySlug(
    slug: string,
  ): Promise<(PublicJudge & { accountId: string }) | null>;

  /** Name and directory state of the accounts among `accountIds` with a profile. */
  findDirectoryStatus(
    accountIds: readonly string[],
  ): Promise<JudgeDirectoryStatus[]>;
}
