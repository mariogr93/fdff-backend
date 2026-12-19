export const I_COACH_DIRECTORY_REPOSITORY = 'I_COACH_DIRECTORY_REPOSITORY';

/** What other slices may know about a coach: the public name and whether the account is ACTIVE. */
export interface CoachSummary {
  accountId: string;
  displayName: string;
  isActive: boolean;
}

export interface ICoachDirectoryRepository {
  /** ACTIVE coaches only, sorted by display name. */
  listActive(): Promise<CoachSummary[]>;

  /** A coach in any status, or null when no COACH account has this id. */
  findById(accountId: string): Promise<CoachSummary | null>;
}
