import { InvalidJudgeBioException } from './exceptions/invalid-judge-bio.exception';
import { InvalidJudgeSinceYearException } from './exceptions/invalid-judge-since-year.exception';

export const JUDGE_SINCE_MIN_YEAR = 1950;
export const JUDGE_BIO_MAX = 1000;

export interface JudgeProfileInput {
  accountId: string;
  judgeSinceYear?: number | null;
  bio?: string | null;
  showInPublicDirectory: boolean;
}

/**
 * What a judge adds to the account profile for the public directory. Only the
 * judge writes it. An administrator's block ("hidden") is not part of it, so
 * saving these data can never lift the block.
 */
export class JudgeProfile {
  private constructor(
    public readonly accountId: string,
    public readonly judgeSinceYear: number | null,
    public readonly bio: string | null,
    public readonly showInPublicDirectory: boolean,
  ) {}

  /** `currentYear` is a parameter so the year rule needs no faked time. */
  static create(input: JudgeProfileInput, currentYear: number): JudgeProfile {
    const year = input.judgeSinceYear ?? null;
    if (
      year !== null &&
      (!Number.isInteger(year) ||
        year < JUDGE_SINCE_MIN_YEAR ||
        year > currentYear)
    ) {
      throw new InvalidJudgeSinceYearException();
    }
    const bio = input.bio?.trim() || null;
    if (bio !== null && bio.length > JUDGE_BIO_MAX) {
      throw new InvalidJudgeBioException();
    }
    return new JudgeProfile(
      input.accountId,
      year,
      bio,
      input.showInPublicDirectory,
    );
  }

  /** Rebuilds a stored record, which was validated when it was saved. */
  static restore(input: JudgeProfileInput): JudgeProfile {
    return new JudgeProfile(
      input.accountId,
      input.judgeSinceYear ?? null,
      input.bio ?? null,
      input.showInPublicDirectory,
    );
  }
}
