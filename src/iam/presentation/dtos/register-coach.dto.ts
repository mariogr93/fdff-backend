import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { IsPasswordStrong } from '../../../shared/validators/password-strength.validator';

/** Public coach signup. There is no role field: the route only creates coaches. */
export class RegisterCoachDto {
  @IsEmail()
  @MaxLength(100)
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(20)
  @IsPasswordStrong()
  password: string;

  /**
   * Platform or gym name shown to athletes. Trimmed, then 2 to 80 characters
   * (checked by CoachProfile); unique ignoring case.
   */
  @IsString()
  @MaxLength(200)
  displayName: string;
}
