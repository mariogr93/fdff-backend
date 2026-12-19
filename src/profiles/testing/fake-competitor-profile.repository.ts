import { ICompetitorProfileRepository } from '../application/ports/competitor-profile.repository';
import { ProfileAuditEntry } from '../application/ports/profile.repository';
import { CompetitorProfile } from '../domain/competitor-profile.model';

/** In-memory ICompetitorProfileRepository. */
export class FakeCompetitorProfileRepository implements ICompetitorProfileRepository {
  readonly profiles = new Map<string, CompetitorProfile>();
  readonly audits: ProfileAuditEntry[] = [];

  constructor(seed: CompetitorProfile[] = []) {
    for (const profile of seed) this.profiles.set(profile.accountId, profile);
  }

  findByAccountId(accountId: string): Promise<CompetitorProfile | null> {
    return Promise.resolve(this.profiles.get(accountId) ?? null);
  }

  save(
    profile: CompetitorProfile,
    audit: ProfileAuditEntry | null,
  ): Promise<void> {
    this.profiles.set(profile.accountId, profile);
    if (audit) this.audits.push(audit);
    return Promise.resolve();
  }
}
