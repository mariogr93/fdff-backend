import {
  CoachedAthleteRow,
  ICoachedAthleteRepository,
} from '../application/ports/coached-athlete.repository';
import { ProfileAuditEntry } from '../application/ports/profile.repository';
import { CompetitorProfile } from '../domain/competitor-profile.model';
import { Profile } from '../domain/profile.model';
import { FakeCompetitorProfileRepository } from './fake-competitor-profile.repository';
import { FakeProfileRepository } from './fake-profile.repository';

/** In-memory ICoachedAthleteRepository over the other two fakes, so one store is shared. */
export class FakeCoachedAthleteRepository implements ICoachedAthleteRepository {
  /** Set to make the next create fail, as a database error would. */
  failNextCreate: Error | null = null;

  constructor(
    private readonly profiles: FakeProfileRepository,
    private readonly competitors: FakeCompetitorProfileRepository,
  ) {}

  async create(
    profile: Profile,
    competitor: CompetitorProfile,
    audit: ProfileAuditEntry,
  ): Promise<void> {
    if (this.failNextCreate) {
      const error = this.failNextCreate;
      this.failNextCreate = null;
      throw error;
    }
    await this.profiles.save(profile, audit);
    await this.competitors.save(competitor, null);
  }

  listByCoach(coachAccountId: string): Promise<CoachedAthleteRow[]> {
    const rows = [...this.competitors.profiles.values()]
      .filter((competitor) => competitor.coachAccountId === coachAccountId)
      .flatMap((competitor) => {
        const profile = this.profiles.profiles.get(competitor.accountId);
        return profile
          ? [
              {
                accountId: profile.accountId,
                firstName: profile.firstName,
                lastName: profile.lastName,
              },
            ]
          : [];
      })
      .sort(
        (a, b) =>
          a.lastName.localeCompare(b.lastName) ||
          a.firstName.localeCompare(b.firstName),
      );
    return Promise.resolve(rows);
  }
}
