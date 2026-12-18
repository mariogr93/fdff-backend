import { Gender } from '../../domain/enums/gender.enum';

/**
 * What a JUDGE sees of a profile (decided 2026-12-16): no cédula and no
 * birthdate, only the age worked out from it.
 */
export class ProfileSummaryResponseDto {
  accountId: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  /** Whole years today (UTC). */
  age: number;
  phone: string | null;
}
