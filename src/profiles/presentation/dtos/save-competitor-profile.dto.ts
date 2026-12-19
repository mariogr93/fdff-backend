import { IsInt, IsNumber, IsOptional, IsUUID } from 'class-validator';

/**
 * Shape checks only. The ranges (height 100 to 250 cm, weight 30 to 250 kg,
 * rounded to one decimal) live in CompetitorProfile, which answers with its
 * own exceptions. Everything is optional; null or a missing field clears it.
 */
export class SaveCompetitorProfileDto {
  /** Whole centimetres, 100 to 250. */
  @IsOptional()
  @IsInt()
  heightCm?: number | null;

  /** Kilograms, 30 to 250, rounded to one decimal. */
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  weightKg?: number | null;

  /** An ACTIVE coach from GET /coaches; null for "Sin entrenador". */
  @IsOptional()
  @IsUUID()
  coachAccountId?: string | null;
}
