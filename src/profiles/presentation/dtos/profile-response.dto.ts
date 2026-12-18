import { Gender } from '../../domain/enums/gender.enum';

/**
 * The full profile. Only the owner and ADMIN receive it (JUDGE gets
 * ProfileSummaryResponseDto); masking the cédula in admin views is a frontend
 * rule.
 */
export class ProfileResponseDto {
  accountId: string;
  /** 11 digits, no hyphens. */
  cedula: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  /** YYYY-MM-DD. */
  birthdate: string;
  phone: string | null;
}
