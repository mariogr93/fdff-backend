import { AccountStatus } from '../../../iam/domain/enums/account-status.enum';
import { UserRoles } from '../../../iam/domain/enums/user-roles.enums';

export const I_ACCOUNT_DIRECTORY = 'I_ACCOUNT_DIRECTORY';

export interface CoachInfo {
  accountId: string;
  displayName: string;
  isActive: boolean;
}

export interface AccountInfo {
  accountId: string;
  email: string;
  status: AccountStatus;
}

export interface ProvisionedAthleteInfo {
  accountId: string;
  email: string;
  /** Plain text, returned once to the coach. Never store or log it. */
  temporaryPassword: string;
}

/** What this slice asks IAM about accounts. Implemented through IAM's exported use cases. */
export interface IAccountDirectory {
  /** The account's role, or null when no account has this id. */
  findRole(accountId: string): Promise<UserRoles | null>;

  /** A coach in any status, or null when no COACH account has this id. */
  findCoach(accountId: string): Promise<CoachInfo | null>;

  /** Email and status of the accounts that exist among `ids`. */
  findAccounts(ids: readonly string[]): Promise<AccountInfo[]>;

  /** Ids of the ACTIVE judge accounts. */
  listActiveJudgeIds(): Promise<string[]>;

  /** One page of the judge accounts in any status, newest first. */
  listJudgeAccounts(
    page: number,
    limit: number,
  ): Promise<{ rows: AccountInfo[]; total: number }>;

  /**
   * Creates an ACTIVE athlete with a one-time temporary password. Throws
   * AccountAlreadyExistsException when the email is taken.
   */
  provisionAthlete(
    accountId: string,
    email: string,
  ): Promise<ProvisionedAthleteInfo>;

  /** Deletes an account created by provisionAthlete, only if it never signed in. */
  discardProvisionedAccount(accountId: string): Promise<void>;
}
