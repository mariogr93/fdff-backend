import { Inject, Injectable } from '@nestjs/common';
import {
  I_COACH_DIRECTORY_REPOSITORY,
  type CoachSummary,
  type ICoachDirectoryRepository,
} from '../ports/coach-directory.repository';

/** The athletes' coach selector: ACTIVE coaches, by display name. */
@Injectable()
export class ListActiveCoachesUseCase {
  constructor(
    @Inject(I_COACH_DIRECTORY_REPOSITORY)
    private readonly coaches: ICoachDirectoryRepository,
  ) {}

  execute(): Promise<CoachSummary[]> {
    return this.coaches.listActive();
  }
}
