import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/**
 * Shape checks only. The year range and the 1000 character bio limit live in
 * JudgeProfile, which answers with its own exceptions.
 */
export class SaveJudgeProfileDto {
  /** Year the person became a judge, 1950 to the current year. */
  @IsOptional()
  @IsInt()
  judgeSinceYear?: number | null;

  /** Plain text, trimmed, at most 1000 characters. */
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string | null;

  /** The judge's consent to appear in the public directory. Always sent. */
  @IsBoolean()
  showInPublicDirectory: boolean;
}
