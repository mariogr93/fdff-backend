import { IsBoolean } from 'class-validator';

export class SetJudgeVisibilityDto {
  /** True blocks the judge from the public directory; false lifts the block. */
  @IsBoolean()
  hidden: boolean;
}
