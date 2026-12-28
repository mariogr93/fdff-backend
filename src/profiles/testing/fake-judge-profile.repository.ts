import {
  IJudgeProfileRepository,
  JudgeDirectoryStatus,
  JudgeProfileRecord,
  PublicJudge,
} from '../application/ports/judge-profile.repository';
import { ProfileAuditEntry } from '../application/ports/profile.repository';
import { JudgeNameTakenException } from '../domain/exceptions/judge-name-taken.exception';
import { ProfileRequiredException } from '../domain/exceptions/profile-required.exception';
import { JudgeProfile } from '../domain/judge-profile.model';
import { FakeProfileRepository } from './fake-profile.repository';

/** In-memory IJudgeProfileRepository; names come from the profile fake. */
export class FakeJudgeProfileRepository implements IJudgeProfileRepository {
  readonly records = new Map<string, JudgeProfileRecord>();
  readonly audits: ProfileAuditEntry[] = [];

  constructor(private readonly profiles: FakeProfileRepository) {}

  findByAccountId(accountId: string): Promise<JudgeProfileRecord | null> {
    return Promise.resolve(this.records.get(accountId) ?? null);
  }

  save(judge: JudgeProfile, slug: string): Promise<void> {
    if (!this.profiles.profiles.has(judge.accountId)) {
      return Promise.reject(new ProfileRequiredException());
    }
    const taken = [...this.records.values()].some(
      (other) =>
        other.judge.accountId !== judge.accountId && other.slug === slug,
    );
    if (taken) return Promise.reject(new JudgeNameTakenException());

    const hiddenByAdmin =
      this.records.get(judge.accountId)?.hiddenByAdmin ?? false;
    this.records.set(judge.accountId, { judge, slug, hiddenByAdmin });
    return Promise.resolve();
  }

  setHidden(
    accountId: string,
    hidden: boolean,
    audit: ProfileAuditEntry,
  ): Promise<void> {
    const record = this.records.get(accountId);
    if (record) {
      this.records.set(accountId, { ...record, hiddenByAdmin: hidden });
    }
    this.audits.push(audit);
    return Promise.resolve();
  }

  listPublic(
    accountIds: readonly string[],
    page: number,
    limit: number,
  ): Promise<{ rows: PublicJudge[]; total: number }> {
    const rows = this.published()
      .filter((judge) => accountIds.includes(judge.accountId))
      .sort(
        (a, b) =>
          a.lastName.localeCompare(b.lastName) ||
          a.firstName.localeCompare(b.firstName) ||
          a.accountId.localeCompare(b.accountId),
      );
    return Promise.resolve({
      rows: rows
        .slice((page - 1) * limit, page * limit)
        .map(({ slug, firstName, lastName, judgeSinceYear, bio }) => ({
          slug,
          firstName,
          lastName,
          judgeSinceYear,
          bio,
        })),
      total: rows.length,
    });
  }

  findPublicBySlug(
    slug: string,
  ): Promise<(PublicJudge & { accountId: string }) | null> {
    return Promise.resolve(
      this.published().find((judge) => judge.slug === slug) ?? null,
    );
  }

  findDirectoryStatus(
    accountIds: readonly string[],
  ): Promise<JudgeDirectoryStatus[]> {
    return Promise.resolve(
      accountIds.flatMap((accountId) => {
        const profile = this.profiles.profiles.get(accountId);
        if (!profile) return [];
        const record = this.records.get(accountId);
        return [
          {
            accountId,
            firstName: profile.firstName,
            lastName: profile.lastName,
            hasJudgeData: record !== undefined,
            showInPublicDirectory: record?.judge.showInPublicDirectory ?? false,
            hiddenByAdmin: record?.hiddenByAdmin ?? false,
          },
        ];
      }),
    );
  }

  private published(): (PublicJudge & { accountId: string })[] {
    return [...this.records.values()].flatMap((record) => {
      const profile = this.profiles.profiles.get(record.judge.accountId);
      if (
        !profile ||
        !record.judge.showInPublicDirectory ||
        record.hiddenByAdmin
      ) {
        return [];
      }
      return [
        {
          accountId: record.judge.accountId,
          slug: record.slug,
          firstName: profile.firstName,
          lastName: profile.lastName,
          judgeSinceYear: record.judge.judgeSinceYear,
          bio: record.judge.bio,
        },
      ];
    });
  }
}
