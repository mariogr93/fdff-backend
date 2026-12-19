import {
  CoachSummary,
  ICoachDirectoryRepository,
} from '../application/ports/coach-directory.repository';

/** In-memory ICoachDirectoryRepository. */
export class FakeCoachDirectoryRepository implements ICoachDirectoryRepository {
  constructor(private readonly coaches: CoachSummary[] = []) {}

  listActive(): Promise<CoachSummary[]> {
    return Promise.resolve(
      this.coaches
        .filter((coach) => coach.isActive)
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    );
  }

  findById(accountId: string): Promise<CoachSummary | null> {
    return Promise.resolve(
      this.coaches.find((coach) => coach.accountId === accountId) ?? null,
    );
  }
}
