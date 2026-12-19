import { Inject, Injectable } from '@nestjs/common';
import {
  I_COACH_DIRECTORY_REPOSITORY,
  type CoachSummary,
  type ICoachDirectoryRepository,
} from '../ports/coach-directory.repository';

/** Exported for other slices: they ask IAM about a coach, never read its tables. */
@Injectable()
export class FindCoachUseCase {
  constructor(
    @Inject(I_COACH_DIRECTORY_REPOSITORY)
    private readonly coaches: ICoachDirectoryRepository,
  ) {}

  execute(accountId: string): Promise<CoachSummary | null> {
    return this.coaches.findById(accountId);
  }
}
