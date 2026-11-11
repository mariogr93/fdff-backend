import { InvalidCoachDisplayNameException } from './exceptions/invalid-coach-display-name.exception';

export const COACH_DISPLAY_NAME_MIN = 2;
export const COACH_DISPLAY_NAME_MAX = 80;

/**
 * The public face of a COACH account: the platform or gym name athletes pick
 * in the coach selector. One per COACH account, created with it.
 *
 * Uniqueness ignoring case is enforced by the database (a unique index on
 * lower(display_name)), because only the store sees every other coach.
 */
export class CoachProfile {
  private constructor(
    public readonly accountId: string,
    public readonly displayName: string,
  ) {}

  /** Trims the name and refuses one outside the length limits. */
  static create(accountId: string, displayName: string): CoachProfile {
    const trimmed = displayName.trim();
    if (
      trimmed.length < COACH_DISPLAY_NAME_MIN ||
      trimmed.length > COACH_DISPLAY_NAME_MAX
    ) {
      throw new InvalidCoachDisplayNameException();
    }
    return new CoachProfile(accountId, trimmed);
  }

  /** Rebuilds a stored profile, which was validated when it was created. */
  static restore(accountId: string, displayName: string): CoachProfile {
    return new CoachProfile(accountId, displayName);
  }
}
