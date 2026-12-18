import {
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { Gender } from '../../domain/enums/gender.enum';

/**
 * Shape checks only. The rules (11-digit cédula, trimmed names, birthdate in
 * the past, phone characters) live in Profile and Cedula, which answer with
 * their own exceptions.
 */
export class SaveProfileDto {
  /** 11 digits; hyphens and spaces are removed, so 001-1234567-8 is accepted. */
  @IsString()
  @MaxLength(20)
  cedula: string;

  /** Trimmed, then 1 to 100 characters. */
  @IsString()
  @MaxLength(200)
  firstName: string;

  /** Trimmed, then 1 to 100 characters. */
  @IsString()
  @MaxLength(200)
  lastName: string;

  @IsEnum(Gender)
  gender: Gender;

  /** Calendar date YYYY-MM-DD, from 1900-01-01 up to yesterday. */
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'birthdate must be a date in YYYY-MM-DD format',
  })
  birthdate: string;

  /** Optional. 7 to 20 characters: digits, spaces, "+", "-", "(" or ")". Blank or null clears it. */
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string | null;
}
