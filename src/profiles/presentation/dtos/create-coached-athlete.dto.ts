import {
  IsEmail,
  IsInt,
  IsNumber,
  IsOptional,
  MaxLength,
} from 'class-validator';
import { SaveProfileDto } from './save-profile.dto';

/**
 * A coach creates an athlete: the login email, the personal data (same rules
 * as SaveProfileDto) and optional height and weight. The athlete's coach is
 * the signed-in coach; there is no coach or role field.
 */
export class CreateCoachedAthleteDto extends SaveProfileDto {
  /** The athlete's login. Unique across the federation. */
  @IsEmail()
  @MaxLength(100)
  email: string;

  /** Whole centimetres, 100 to 250. */
  @IsOptional()
  @IsInt()
  heightCm?: number | null;

  /** Kilograms, 30 to 250, rounded to one decimal. */
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  weightKg?: number | null;
}
