import {
  IProfileRepository,
  ProfileAuditEntry,
} from '../application/ports/profile.repository';
import { Cedula } from '../domain/cedula';
import { CedulaAlreadyRegisteredException } from '../domain/exceptions/cedula-already-registered.exception';
import { ProfileAccountNotFoundException } from '../domain/exceptions/profile-account-not-found.exception';
import { Profile } from '../domain/profile.model';

/**
 * In-memory IProfileRepository with the database's rules: a unique cédula,
 * and a profile only for an account that exists (when `accountIds` is given).
 */
export class FakeProfileRepository implements IProfileRepository {
  readonly profiles = new Map<string, Profile>();
  readonly audits: ProfileAuditEntry[] = [];
  /** Judge addresses a save asked to move. */
  readonly slugUpdates: { accountId: string; slug: string }[] = [];

  constructor(
    seed: Profile[] = [],
    private readonly accountIds?: ReadonlySet<string>,
  ) {
    for (const profile of seed) this.profiles.set(profile.accountId, profile);
  }

  findByAccountId(accountId: string): Promise<Profile | null> {
    return Promise.resolve(this.profiles.get(accountId) ?? null);
  }

  isCedulaTaken(cedula: Cedula): Promise<boolean> {
    return Promise.resolve(
      [...this.profiles.values()].some((profile) =>
        profile.cedula.equals(cedula),
      ),
    );
  }

  save(
    profile: Profile,
    audit: ProfileAuditEntry | null,
    judgeSlug?: string,
  ): Promise<void> {
    if (this.accountIds && !this.accountIds.has(profile.accountId)) {
      return Promise.reject(new ProfileAccountNotFoundException());
    }
    const cedulaTaken = [...this.profiles.values()].some(
      (other) =>
        other.accountId !== profile.accountId &&
        other.cedula.equals(profile.cedula),
    );
    if (cedulaTaken) {
      return Promise.reject(new CedulaAlreadyRegisteredException());
    }
    this.profiles.set(profile.accountId, profile);
    if (audit) this.audits.push(audit);
    if (judgeSlug) {
      this.slugUpdates.push({
        accountId: profile.accountId,
        slug: judgeSlug,
      });
    }
    return Promise.resolve();
  }
}
