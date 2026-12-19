import { UserRoles } from '../../../iam/domain/enums/user-roles.enums';

export const I_ACCOUNT_DIRECTORY = 'I_ACCOUNT_DIRECTORY';

export interface CoachInfo {
  accountId: string;
  displayName: string;
  isActive: boolean;
}

/** What this slice asks IAM about accounts. Implemented through IAM's exported use cases. */
export interface IAccountDirectory {
  /** The account's role, or null when no account has this id. */
  findRole(accountId: string): Promise<UserRoles | null>;

  /** A coach in any status, or null when no COACH account has this id. */
  findCoach(accountId: string): Promise<CoachInfo | null>;
}
